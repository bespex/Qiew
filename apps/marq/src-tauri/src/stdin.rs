//! `marq --stdin [--title <text>]`: another program (Tasqlet) hands Marq a document over standard
//! input, one version after the other, and Marq shows the latest. Nothing is written to disk.
//!
//! The protocol: UTF-8 text, each document ended by a NUL byte (`\0`; Markdown has none). Each
//! complete document replaces the one shown. Several within [`SETTLE`] count as one, the last. A
//! document without its NUL when the input ends is dropped: the sender stopped in the middle of it.
//! The end of the input closes the window: the preview belongs to what the sender has open.
//!
//! With `--annotate` the blocks may be commented; each comment goes to the program that started
//! Marq (`CODEDECK_SOCKET`, frame `codedeck.rs`, `block_comment`), named by `--id`. Nothing is written.
//!
//! A caller finds out whether the installed Marq can do this with `marq --help`, which lists
//! `--stdin`; that, like `--version`, ends without a window in every Marq since 0.2. Asking with
//! `--stdin` itself would not do: a Marq that does not know it opens an empty window.

use std::io::Read;
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};

use crate::Document;

/// How long Marq waits after a document for a newer one before drawing: while the sender types,
/// at most this often.
const SETTLE: Duration = Duration::from_millis(100);

/// Cuts a byte stream into the documents ended by NUL; a document may come in several reads, and
/// a read may hold several documents.
#[derive(Default)]
pub struct Splitter {
    pending: Vec<u8>,
}

impl Splitter {
    /// The documents `bytes` completes, in order.
    pub fn feed(&mut self, bytes: &[u8]) -> Vec<String> {
        let mut done = Vec::new();
        for part in bytes.split_inclusive(|b| *b == 0) {
            match part.strip_suffix(&[0]) {
                Some(end) => {
                    self.pending.extend_from_slice(end);
                    done.push(String::from_utf8_lossy(&self.pending).into_owned());
                    self.pending.clear();
                }
                None => self.pending.extend_from_slice(part),
            }
        }
        done
    }
}

/// The document to show after `first`: the last of those that come within [`SETTLE`] of it.
/// The bool says whether the input has ended meanwhile.
fn settle(first: String, documents: &Receiver<String>) -> (String, bool) {
    let until = Instant::now() + SETTLE;
    let mut latest = first;
    loop {
        match documents.recv_timeout(until.saturating_duration_since(Instant::now())) {
            Ok(document) => latest = document,
            Err(RecvTimeoutError::Timeout) => return (latest, false),
            Err(RecvTimeoutError::Disconnected) => return (latest, true),
        }
    }
}

/// The stream's window: its title and the document shown last, for a frontend that starts (or is
/// reloaded) after it came.
#[derive(Clone, Serialize)]
pub struct Session {
    title: String,
    document: Option<Document>,
    /// `--annotate`: blocks may be commented, the comments are sent (never written).
    annotate: bool,
    /// They have somewhere to go: `CODEDECK_SOCKET` and `--id` of this call.
    connected: bool,
    /// What the caller named the document (`--id`), sent along as `doc`.
    doc: Option<String>,
}

/// Managed by Tauri when Marq was started with `--stdin`.
pub struct Stdin(Mutex<Session>);

impl Stdin {
    pub fn new(title: Option<String>) -> Self {
        let given = qiew_frame::launch::stream_grants();
        let doc = qiew_frame::launch::get().id.clone();
        Self(Mutex::new(Session {
            title: title.unwrap_or_else(|| "Marq".into()),
            document: None,
            annotate: given.annotate,
            connected: given.annotate && given.codedeck_socket.is_some() && doc.is_some(),
            doc,
        }))
    }

    pub fn title(&self) -> String {
        self.0.lock().unwrap().title.clone()
    }
}

/// A file name for the document, made of the title (for the export's save dialog): no directory.
pub fn file_name(title: &str) -> std::path::PathBuf {
    let name: String = title.chars().map(|c| if matches!(c, '/' | '\\' | '\0') || c.is_control() { '_' } else { c }).collect();
    let name = name.trim().trim_start_matches('.');
    format!("{}.md", if name.is_empty() { "Marq" } else { name }).into()
}

fn document(content: String) -> Document {
    Document { path: String::new(), dir: String::new(), content, annotate: false, writable: false }
}

/// Starts reading standard input: each document goes to the window as "stdin-document", the end
/// of the input closes Marq.
pub fn start(app: &AppHandle) {
    let (tx, documents) = mpsc::channel::<String>();
    thread::spawn(move || {
        let mut input = std::io::stdin().lock();
        let mut splitter = Splitter::default();
        let mut buffer = [0u8; 64 * 1024];
        loop {
            match input.read(&mut buffer) {
                Ok(0) => break,
                Ok(n) => {
                    for document in splitter.feed(&buffer[..n]) {
                        if tx.send(document).is_err() {
                            return;
                        }
                    }
                }
                Err(e) if e.kind() == std::io::ErrorKind::Interrupted => {}
                Err(e) => {
                    eprintln!("marq: standard input: {e}");
                    break;
                }
            }
        }
        // Dropping `tx` tells the other side.
    });

    let app = app.clone();
    thread::spawn(move || {
        while let Ok(first) = documents.recv() {
            let (content, ended) = settle(first, &documents);
            let document = document(content);
            app.state::<Stdin>().0.lock().unwrap().document = Some(document.clone());
            let _ = app.emit("stdin-document", document);
            if ended {
                break;
            }
        }
        app.exit(0);
    });
}

/// The stream's title and latest document, or None if Marq shows a file.
#[tauri::command]
pub fn stdin_session(app: AppHandle) -> Option<Session> {
    app.try_state::<Stdin>().map(|s| s.0.lock().unwrap().clone())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cuts_at_nul_across_reads() {
        let mut s = Splitter::default();
        assert_eq!(s.feed(b"# Eins\0# Zw"), vec!["# Eins"]);
        assert!(s.feed(b"ei\n\n- a").is_empty(), "nothing complete yet");
        assert_eq!(s.feed(b"\n- b\0\0x"), vec!["# Zwei\n\n- a\n- b", ""], "an empty document is one too");
        assert_eq!(s.feed(b"y\0"), vec!["xy"]);
        assert!(s.feed(b"").is_empty());
    }

    #[test]
    fn a_character_split_between_reads_stays_whole() {
        let mut s = Splitter::default();
        let text = "Grüße".as_bytes();
        assert!(s.feed(&text[..3]).is_empty()); // "Gr" and the first byte of "ü"
        assert_eq!(s.feed(&[&text[3..], b"\0"].concat()), vec!["Grüße"]);
    }

    #[test]
    fn the_export_is_named_after_the_title() {
        assert_eq!(file_name("Einkauf: Liste"), std::path::PathBuf::from("Einkauf: Liste.md"));
        assert_eq!(file_name("a/b"), std::path::PathBuf::from("a_b.md"));
        assert_eq!(file_name(" .. "), std::path::PathBuf::from("Marq.md"));
        assert_eq!(file_name("../x").parent(), Some(std::path::Path::new("")), "never a directory");
    }

    #[test]
    fn only_the_last_of_quick_documents_counts() {
        let (tx, rx) = mpsc::channel();
        tx.send("zwei".to_string()).unwrap();
        tx.send("drei".to_string()).unwrap();
        assert_eq!(settle("eins".into(), &rx), ("drei".into(), false));
        drop(tx);
        assert_eq!(settle("vier".into(), &rx), ("vier".into(), true), "the end of the input is noticed");
    }
}
