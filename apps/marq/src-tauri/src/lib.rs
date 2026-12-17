//! Marq – Markdown viewer.
//!
//! Zero-Touch-Policy: this backend never writes to the files it shows; they
//! are only read, the watcher merely observes. The one exception: a file
//! named with `--annotate`, and the Markdown files beside it, take comments, and only comment lines change
//! ([`md_annotate`]). Besides, the HTML export writes to a path the user picked
//! in the save dialog ([`export`]); as an AppImage, an accepted update
//! replaces the image file. With `--stdin` ([`stdin`]) Marq shows what another program
//! sends and touches no file at all; with `--annotate` too, its comments are only sent to the
//! program that started it (`CODEDECK_SOCKET`).

mod export;
mod stdin;

use std::fs;
use std::path::{Path, PathBuf};

use qiew_frame::md_annotate::{self, is_markdown};
use qiew_frame::{AppInfo, Viewer};
use serde::Serialize;
use tauri::{AppHandle, Manager, State, WebviewWindow};

static INFO: AppInfo = AppInfo {
    name: "Marq",
    bin: "marq",
    version: env!("CARGO_PKG_VERSION"),
    say: "Marc",
    ipa: "mɑːk",
    generic_name: "Markdown Viewer",
    comment: "Read-only Markdown viewer",
    categories: "Utility;Viewer;TextTools;",
    mime_types: &["text/markdown", "text/x-markdown"],
    open_with: &[],
    mime_definition: None,
    files: "Markdown-Dateien (.md)",
    extensions: &[".md", ".markdown"],
    features: &[
        "Renders Markdown as a page: headings, lists, tables, quotes, code, images.",
        "Links to other Markdown files open in place, with back and forward; web links open in the browser.",
        "Draws Mermaid diagrams (```mermaid blocks) in place; each opens in Maiqe for zoom and export.",
        "Search (Ctrl+F), copy the source, eleven colour themes.",
        "Pages through the Markdown files of a folder (←/→).",
        "Exports the page as one HTML file.",
        "Shows what another program sends over standard input, live, without a file (--stdin); with --annotate its blocks take comments for the AI, sent to CodeDeck.",
    ],
    usage: &[],
    options: &[
        (
            "--annotate",
            "allow comments on blocks: written into the file and the Markdown files beside it (<!-- @ai: … -->), nothing else; or, with --stdin, sent to CODEDECK_SOCKET, nothing written",
        ),
        (
            "--stdin",
            "show the documents standard input sends, each ended by a NUL byte, the latest replacing the one before; closes when the input ends",
        ),
        ("--title <text>", "with --stdin: the window's title"),
        ("--id <text>", "with --stdin --annotate: names the document in the comments sent; without it none are sent"),
    ],
};

#[derive(Clone, Serialize)]
pub(crate) struct Document {
    path: String,
    dir: String,
    content: String,
    /// Started with `--annotate` for this file: comments may be added, ticked and removed.
    annotate: bool,
    /// The file can be written (only asked when `annotate`).
    writable: bool,
}

fn load(path: &Path) -> Result<Document, String> {
    let content = fs::read_to_string(path)
        .map_err(|e| format!("{}: {e}", path.display()))?;
    let annotate = md_annotate::allowed(path);
    Ok(Document {
        annotate,
        writable: annotate && md_annotate::writable(path),
        path: path.to_string_lossy().into_owned(),
        dir: path
            .parent()
            .map(|p| p.to_string_lossy().into_owned())
            .unwrap_or_default(),
        content,
    })
}

/// Reads a Markdown file, starts watching it and grants the webview read
/// access to its directory (for relative images).
#[tauri::command]
fn open_file(
    path: String,
    app: AppHandle,
    window: WebviewWindow,
    viewer: State<'_, Viewer>,
) -> Result<Document, String> {
    let path: PathBuf = fs::canonicalize(&path).map_err(|e| format!("{path}: {e}"))?;
    let doc = load(&path)?;

    if let Some(dir) = path.parent() {
        let _ = app.asset_protocol_scope().allow_directory(dir, true);
    }
    viewer.watch(&app, &path, load);

    if let Some(name) = path.file_name() {
        let _ = window.set_title(&format!("{} – Marq", name.to_string_lossy()));
    }
    Ok(doc)
}

/// The Markdown files in the directory of `path`, for paging through them; the
/// frontend sorts them. Hidden files are left out. Only names are read.
#[tauri::command]
fn sibling_files(path: String) -> Vec<String> {
    let Some(entries) = Path::new(&path).parent().and_then(|dir| fs::read_dir(dir).ok()) else {
        return Vec::new();
    };
    entries
        .flatten()
        .map(|e| e.path())
        .filter(|p| {
            let hidden = p.file_name().is_some_and(|n| n.to_string_lossy().starts_with('.'));
            !hidden && is_markdown(p) && p.is_file()
        })
        .map(|p| p.to_string_lossy().into_owned())
        .collect()
}

#[tauri::command]
fn initial_file(viewer: State<'_, Viewer>) -> Option<String> {
    viewer.initial_file()
}

/// The frontend is ready to be seen (colour theme applied, first file shown).
#[tauri::command]
fn show_window(window: WebviewWindow, viewer: State<'_, Viewer>) {
    viewer.show(&window);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Identifier until 0.3 (de.lab.marq); keeps settings and the colour theme.
    #[cfg(target_os = "linux")]
    qiew_frame::migrate::from_old_identifiers("net.spex.marq", &["de.lab.marq"]);
    if qiew_frame::handle_cli(&INFO) {
        return;
    }
    let launch = qiew_frame::launch::get();

    let mut builder = tauri::Builder::default();
    if launch.stdin {
        builder = builder.manage(stdin::Stdin::new(launch.title.clone()));
    }
    builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_clipboard_manager::init())
        .manage(Viewer::default())
        .manage(export::exporter())
        .invoke_handler(tauri::generate_handler![open_file, sibling_files, initial_file, show_window, qiew_frame::about::about_info, qiew_frame::about::open_about_link, qiew_frame::export::export_info, qiew_frame::export::export_file, qiew_frame::launch::take_line, qiew_frame::launch::ai_reference, qiew_frame::launch::reference_project, qiew_frame::launch::take_anchor, qiew_frame::siblings::has_viewer, qiew_frame::siblings::open_in_viewer, stdin::stdin_session, qiew_frame::codedeck::send_comment, md_annotate::read_document, md_annotate::save_annotated])
        .setup(|app| {
            qiew_frame::setup(app, &INFO);
            if let Some(stdin) = app.try_state::<stdin::Stdin>() {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.set_title(&format!("{} – Marq", stdin.title()));
                }
                stdin::start(app.handle());
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building Marq")
        .run(|app, event| qiew_frame::on_run_event(app, &event));
}
