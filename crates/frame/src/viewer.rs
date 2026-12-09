//! State of the viewer window, managed by Tauri (`.manage(Viewer::default())`).

use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc;
use std::sync::Mutex;
use std::thread;
use std::time::Duration;

use notify::{EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::Serialize;
use tauri::{AppHandle, Emitter, WebviewWindow};

use crate::window_layout::{self, Geometry};

/// Quiet period after the last file-system event before re-reading. Editors
/// often write a file in several steps; this collapses them into one render.
const DEBOUNCE: Duration = Duration::from_millis(120);

#[derive(Default)]
pub struct Viewer {
    /// Dropping the watcher stops it, which also ends its debounce thread.
    watcher: Mutex<Option<RecommendedWatcher>>,
    /// The file being shown (the one watched).
    current: Mutex<Option<PathBuf>>,
    /// File handed over by the OS before the frontend was listening (macOS).
    pending: Mutex<Option<String>>,
    /// Window geometry before a split layout widened it.
    narrow: Mutex<Option<Geometry>>,
    /// Content width the app asked for (logical pixels), instead of the reading width.
    width: Mutex<Option<f64>>,
    /// The hidden start window has been placed and shown.
    shown: AtomicBool,
}

impl Viewer {
    /// Watches `path` instead of the file watched so far. Whenever it
    /// changes, it is read again with `load` and sent to the frontend as
    /// "file-changed".
    pub fn watch<D, L>(&self, app: &AppHandle, path: &Path, load: L)
    where
        D: Serialize + Clone + Send + 'static,
        L: Fn(&Path) -> Result<D, String> + Send + 'static,
    {
        *self.current.lock().unwrap() = Some(path.to_path_buf());
        let mut slot = self.watcher.lock().unwrap();
        *slot = None; // stop the previous watcher first
        *slot = watch(app, path, load)
            .map_err(|e| eprintln!("{}: watcher unavailable: {e}", app.package_info().name))
            .ok();
    }

    /// Names the file shown, for an app that watches with its own watcher (Hyqe, Trisq: a page and
    /// what it loads); `watch` does it by itself. "Copy reference" names this file.
    pub fn set_current(&self, path: &Path) {
        *self.current.lock().unwrap() = Some(path.to_path_buf());
    }

    /// The file being shown, once one has been opened.
    pub fn current(&self) -> Option<PathBuf> {
        self.current.lock().unwrap().clone()
    }

    /// The file to show at startup: one handed over by the OS (macOS), else
    /// the one named on the command line (double-click on Linux/Windows).
    /// The file the frontend opens when it starts: one handed over by the OS, else the one shown
    /// (the page was reloaded with "Reload": it comes back with the file it showed, which `--reuse`
    /// may have changed since), else the one named at launch.
    pub fn initial_file(&self) -> Option<String> {
        self.pending
            .lock()
            .unwrap()
            .take()
            .or_else(|| self.current().map(|p| p.display().to_string()))
            .or_else(|| crate::launch::get().file.clone())
    }

    #[cfg_attr(not(target_os = "macos"), allow(dead_code))]
    pub(crate) fn set_pending(&self, path: String) {
        *self.pending.lock().unwrap() = Some(path);
    }

    /// Places and shows the window that starts hidden; later calls do
    /// nothing. Called by the frontend once colour theme and first document
    /// are in place, so neither the light default nor the drop target flash
    /// up first (and by a fallback in [`crate::setup`]).
    pub fn show(&self, window: &WebviewWindow) {
        if !self.shown.swap(true, Ordering::SeqCst) {
            window_layout::place_and_show(window, *self.width.lock().unwrap(), crate::launch::get().placement);
        }
    }

    /// For documents with a width of their own: the window gets this content
    /// width (logical pixels) – when it is shown, or right away if it already is.
    pub fn set_width(&self, window: &WebviewWindow, width: f64) {
        // A size given on the command line (`--geometry`) stands.
        if crate::launch::get().placement.is_some_and(|p| p.size.is_some()) {
            return;
        }
        *self.width.lock().unwrap() = Some(width);
        if self.shown.load(Ordering::SeqCst) {
            window_layout::set_width(window, width);
        }
    }

    /// Split layout: stretches the window to the full width of the work
    /// area, or restores the size and position it had before.
    pub fn set_wide(&self, window: &WebviewWindow, wide: bool) {
        let mut narrow = self.narrow.lock().unwrap();
        if wide {
            if narrow.is_none() {
                *narrow = window_layout::widen(window);
            }
        } else if let Some(geometry) = narrow.take() {
            window_layout::restore(window, geometry);
        }
    }
}

/// Watches the parent directory rather than the file itself: editors that save
/// atomically (write temp file, rename over original) replace the inode, which
/// would silently end a watch on the file.
fn watch<D, L>(app: &AppHandle, path: &Path, load: L) -> notify::Result<RecommendedWatcher>
where
    D: Serialize + Clone + Send + 'static,
    L: Fn(&Path) -> Result<D, String> + Send + 'static,
{
    let (tx, rx) = mpsc::channel::<()>();
    let target = path.to_path_buf();

    let mut watcher = notify::recommended_watcher(move |res: notify::Result<notify::Event>| {
        if let Ok(event) = res {
            let relevant = matches!(
                event.kind,
                EventKind::Create(_) | EventKind::Modify(_) | EventKind::Any
            );
            if relevant && event.paths.iter().any(|p| p == &target) {
                let _ = tx.send(());
            }
        }
    })?;
    let dir = path.parent().unwrap_or(Path::new("/"));
    watcher.watch(dir, RecursiveMode::NonRecursive)?;

    let app = app.clone();
    let path = path.to_path_buf();
    thread::spawn(move || {
        // Ends when the watcher (and with it `tx`) is dropped.
        while rx.recv().is_ok() {
            while rx.recv_timeout(DEBOUNCE).is_ok() {}
            // A failed read (file briefly missing mid-save) is skipped; the
            // follow-up create/rename event triggers another attempt.
            if let Ok(doc) = load(&path) {
                let _ = app.emit("file-changed", doc);
            }
        }
    });
    Ok(watcher)
}
