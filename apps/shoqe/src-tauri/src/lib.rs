//! Shoqe – presentations written in Markdown (Marp's format), shown slide by slide. The backend
//! opens a file, follows it and hands its text to the frontend, grants the images it names and
//! prints the format (`--format`); the slides are built in the frontend (KONZEPT.md).
//!
//! Zero-Touch-Policy: this backend never writes to the files it shows; they are only read, the
//! watcher merely observes. Two exceptions: a file named with `--annotate`, and the Markdown files
//! beside it, take comments, the same as in Marq ([`md_annotate`]); only comment lines change. And
//! the presentation shown takes the theme its viewer chose for it, when they ask for it
//! ([`save_theme`]); only the line `theme:` changes. As an AppImage, an accepted update replaces the image file.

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
        "Designs the slides from the colour theme, or from the theme the presentation names (theme: fjord); scales them to any window or projector.",
        "Follows the file while you or an assistant write it, and marks a slide that does not fit.",
        "Presents in full screen (F5, F11) with a presenter: black screen (B), go to slide n (digits, Enter), no screensaver.",
        "Comments on the slides for an assistant (<!-- @ai: … -->) with --annotate, as in Marq.",
        "Copy the source, eleven colour themes.",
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

/// `text` with the line `theme:` of its front matter set to `value`, or taken out for `None`. Without
/// such a line one is added at the top of the front matter; without front matter, one is made for it.
/// Nothing else changes: not the other lines, not their endings.
fn with_theme(text: &str, value: Option<&str>) -> String {
    let lines: Vec<&str> = text.split_inclusive('\n').collect();
    let bare = |l: &str| l.trim_start_matches('\u{feff}').trim().to_string();
    let end = (lines.first().map(|l| bare(l)) == Some("---".into()))
        .then(|| lines.iter().skip(1).position(|l| l.trim() == "---").map(|i| i + 1))
        .flatten();
    let Some(end) = end else {
        return match value {
            Some(v) => format!("---\ntheme: {v}\n---\n{text}"),
            None => text.to_string(),
        };
    };
    let is_theme = |l: &str| {
        let t = l.trim_start();
        t.len() > 5 && t[..5].eq_ignore_ascii_case("theme") && t[5..].trim_start().starts_with(':')
    };
    let mut out: Vec<String> = Vec::with_capacity(lines.len() + 1);
    let mut done = false;
    for (i, line) in lines.iter().enumerate() {
        if i > 0 && i < end && is_theme(line) {
            if let (Some(v), false) = (value, done) {
                let ending = if line.ends_with("\r\n") { "\r\n" } else { "\n" };
                out.push(format!("theme: {v}{ending}"));
            }
            done = true;
            continue;
        }
        out.push((*line).to_string());
        if i == 0 && !lines[1..end].iter().any(|l| is_theme(l)) {
            if let Some(v) = value {
                let ending = if line.ends_with("\r\n") { "\r\n" } else { "\n" };
                out.push(format!("theme: {v}{ending}"));
            }
        }
    }
    out.concat()
}

/// A value of `theme:` as the frontend writes it: words of letters, digits and hyphens.
fn valid_theme(value: &str) -> bool {
    !value.trim().is_empty() && value.split(' ').all(|w| !w.is_empty() && w.chars().all(|c| c.is_ascii_alphanumeric() || c == '-'))
}

/// The presentation shown, if `path` names it; nothing else is written by [`save_theme`].
fn shown(path: &str, viewer: &Viewer) -> Option<PathBuf> {
    let path = fs::canonicalize(path).ok()?;
    (viewer.current().as_deref() == Some(path.as_path())).then_some(path)
}

/// Whether the presentation shown can take a theme (asked when the menu opens: it probes the folder).
#[tauri::command]
fn theme_writable(path: String, viewer: State<'_, Viewer>) -> bool {
    shown(&path, &viewer).is_some_and(|p| qiew_frame::write::writable(&p))
}

/// Writes the theme the viewer chose into the presentation shown: only its line `theme:` changes,
/// and only if the file still is `base` (what the frontend showed). `None` takes the line out.
#[tauri::command]
fn save_theme(path: String, base: String, value: Option<String>, viewer: State<'_, Viewer>) -> Result<(), String> {
    let Some(file) = shown(&path, &viewer) else {
        return Err(format!("{path}: Shoqe schreibt das Theme nur in die gezeigte Präsentation"));
    };
    if let Some(v) = &value {
        if !valid_theme(v) {
            return Err(format!("{path}: kein gültiges Theme: {v}"));
        }
    }
    let content = with_theme(&base, value.as_deref());
    qiew_frame::write::save(&file, base.as_bytes(), content.as_bytes(), true, INFO.name).map(drop)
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sets_the_theme_line_only() {
        let text = "---\nmarp: true\ntheme: gaia\npaginate: true\n---\n\n# A\ntheme: not this\n";
        assert_eq!(with_theme(text, Some("fjord line")), "---\nmarp: true\ntheme: fjord line\npaginate: true\n---\n\n# A\ntheme: not this\n");
        assert_eq!(with_theme(text, None), "---\nmarp: true\npaginate: true\n---\n\n# A\ntheme: not this\n");
        // added at the top of the front matter, line endings kept
        assert_eq!(with_theme("---\r\nmarp: true\r\n---\r\n# A\r\n", Some("moon")), "---\r\ntheme: moon\r\nmarp: true\r\n---\r\n# A\r\n");
        // without front matter one is made, only to set a value
        assert_eq!(with_theme("# A\n", Some("paper")), "---\ntheme: paper\n---\n# A\n");
        assert_eq!(with_theme("# A\n", None), "# A\n");
        // Theme in any case, and a second line goes
        assert_eq!(with_theme("---\nTheme: a\ntheme: b\n---\n", Some("ink")), "---\ntheme: ink\n---\n");
    }

    #[test]
    fn takes_only_plain_theme_values() {
        assert!(valid_theme("fjord line") && valid_theme("shoqe-line"));
        assert!(!valid_theme("fjord\nstyle: x") && !valid_theme("") && !valid_theme("a  b") && !valid_theme("a:b"));
    }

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
    // Slides are wide: the window opens like the screen, not as a reading column.
    qiew_frame::window_layout::open_as(qiew_frame::window_layout::Shape::Screen);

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
            qiew_frame::launch::take_line, qiew_frame::launch::ai_reference, qiew_frame::launch::reference_project,
            qiew_frame::siblings::has_viewer,
            qiew_frame::siblings::open_in_viewer,
            qiew_frame::siblings::open_link,
            screensaver::keep_screen_on,
            md_annotate::read_document,
            md_annotate::save_annotated,
            theme_writable,
            save_theme
        ])
        .setup(|app| {
            qiew_frame::setup(app, &INFO);
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building Shoqe")
        .run(|app, event| qiew_frame::on_run_event(app, &event));
}
