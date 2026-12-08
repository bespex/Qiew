//! Shoqe – presentations written in Markdown (Marp's format), shown slide by slide. The backend
//! opens a file, follows it and hands its text to the frontend, grants the images it names and
//! prints the format (`--format`); the slides are built in the frontend (KONZEPT.md).
//!
//! Zero-Touch-Policy: this backend never writes to the files it shows; they are only read, the
//! watcher merely observes. The one exception: a file named with `--annotate`, and the Markdown files
//! beside it, take comments, the same as in Marq ([`md_annotate`]); only comment lines change. As an AppImage, an accepted update replaces the image file.

mod screensaver;

use std::fs;
use std::path::{Path, PathBuf};

use qiew_frame::md_annotate;
use qiew_frame::{AppInfo, Viewer};
use serde::Serialize;
use tauri::{AppHandle, Manager, State, WebviewWindow};

static INFO: AppInfo = AppInfo {
    name: "Shoqe",
    bin: "shoqe",
    version: env!("CARGO_PKG_VERSION"),
    say: "shoke",
    ipa: "ʃoʊk",
    generic_name: "Presentation Viewer",
    comment: "Read-only viewer for presentations written in Markdown",
    categories: "Office;Presentation;Viewer;",
    mime_types: &["text/x-shoqe"],
    open_with: &["text/markdown"],
    mime_definition: Some(include_str!("../shoqe.xml")),
    files: "Shoqe-Präsentationen (.shoqe.md, .shoqe)",
    extensions: &[".shoqe.md", ".shoqe"],
    features: &[
        "Shows a presentation written in Markdown, in the format of Marp; slides are separated by ---.",
        "Designs the slides from the colour scheme; scales them to any window or projector.",
        "Follows the file while you or an assistant write it, and marks a slide that does not fit.",
        "Presents in full screen (F5, F11) with a presenter: black screen (B), go to slide n (digits, Enter), no screensaver.",
        "Comments on the slides for an assistant (<!-- @ai: … -->) with --annotate, as in Marq.",
        "Copy the source, four colour schemes.",
    ],
    usage: &["shoqe --format"],
    options: &[
        ("--format", "print a description of the presentation format (for people and assistants)"),
        (
            "--annotate",
            "allow comments on the blocks of the slides (<!-- @ai: … -->): Shoqe writes them into the file, nothing else",
        ),
    ],
};

/// The format, as `shoqe --format` prints it; the same text is the format page of the website.
const FORMAT: &str = include_str!("../../FORMAT.md");

#[derive(Clone, Serialize)]
struct Document {
    path: String,
    dir: String,
    content: String,
    /// Started with `--annotate` for this file: comments may be added, ticked and removed.
    annotate: bool,
    /// The file can be written (only asked when `annotate`).
    writable: bool,
}

fn load(path: &Path) -> Result<Document, String> {
    let content = fs::read_to_string(path).map_err(|e| format!("{}: {e}", path.display()))?;
    let annotate = md_annotate::allowed(path);
    Ok(Document {
        annotate,
        writable: annotate && md_annotate::writable(path),
        path: path.to_string_lossy().into_owned(),
        dir: path.parent().map(|p| p.to_string_lossy().into_owned()).unwrap_or_default(),
        content,
    })
}

/// Reads a presentation and starts watching it for changes.
#[tauri::command]
fn open_file(path: String, app: AppHandle, window: WebviewWindow, viewer: State<'_, Viewer>) -> Result<Document, String> {
    let path: PathBuf = fs::canonicalize(&path).map_err(|e| format!("{path}: {e}"))?;
    let doc = load(&path)?;
    viewer.watch(&app, &path, load);

    if let Some(name) = path.file_name() {
        let _ = window.set_title(&format!("{} – Shoqe", name.to_string_lossy()));
    }
    Ok(doc)
}

/// The endings of the images a slide may show.
const IMAGES: &[&str] = &["svg", "png", "jpg", "jpeg", "webp", "gif"];

fn is_image(path: &Path) -> bool {
    path.extension().and_then(|e| e.to_str()).is_some_and(|e| IMAGES.iter().any(|i| e.eq_ignore_ascii_case(i)))
}

/// The images the presentation names (paths resolved against its folder by the frontend): each one
/// that exists and is an image is granted to the webview on its own, nothing else (not the folder,
/// as in Marq). Answers its real path, or `None` if it is missing or no image.
#[tauri::command]
fn resolve_assets(paths: Vec<String>, app: AppHandle) -> Vec<Option<String>> {
    paths
        .iter()
        .map(|p| {
            let real = fs::canonicalize(p).ok().filter(|r| r.is_file() && is_image(r))?;
            app.asset_protocol_scope().allow_file(&real).ok()?;
            Some(real.to_string_lossy().into_owned())
        })
        .collect()
}

#[tauri::command]
fn initial_file(viewer: State<'_, Viewer>) -> Option<String> {
    viewer.initial_file()
}

/// The frontend is ready to be seen (colour scheme applied, first file shown).
#[tauri::command]
fn show_window(window: WebviewWindow, viewer: State<'_, Viewer>) {
    viewer.show(&window);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn grants_images_only() {
        assert!(is_image(Path::new("/a/b.SVG")));
        assert!(is_image(Path::new("/a/b.jpeg")));
        assert!(!is_image(Path::new("/a/b.md")));
        assert!(!is_image(Path::new("/a/png")));
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    if std::env::args().skip(1).any(|a| a == "--format") {
        print!("{FORMAT}");
        return;
    }
    if qiew_frame::handle_cli(&INFO) {
        return;
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_clipboard_manager::init())
        .manage(Viewer::default())
        .manage(screensaver::Inhibit::default())
        .invoke_handler(tauri::generate_handler![
            open_file,
            initial_file,
            show_window,
            resolve_assets,
            qiew_frame::about::about_info,
            qiew_frame::about::open_about_link,
            qiew_frame::launch::take_line,
            qiew_frame::siblings::has_viewer,
            qiew_frame::siblings::open_in_viewer,
            qiew_frame::siblings::open_link,
            screensaver::keep_screen_on,
            md_annotate::read_document,
            md_annotate::save_annotated
        ])
        .setup(|app| {
            qiew_frame::setup(app, &INFO);
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building Shoqe")
        .run(|app, event| qiew_frame::on_run_event(app, &event));
}
