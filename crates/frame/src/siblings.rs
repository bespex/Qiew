//! Handing the file shown to another Qiew viewer, e.g. from a diagram in Marq to Maiqe, where it
//! can be zoomed and exported. Only the viewers of this family can be started this way, and only
//! with the file this window shows: the frontend names the viewer and a line, nothing else.
//!
//! A link in the document to another file ([`open_link`], Shoqe) opens it beside the window: a
//! Markdown file in Marq, at the heading the link names, anything else in the program the desktop
//! opens it with. Only files next to the one shown or below it, by a relative path, never a
//! program.

use std::env;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use tauri::State;

use crate::Viewer;

/// The files in the directory of `path` that this app shows (its `extensions`), for paging through
/// them; the frontend sorts them (packages/frame/src/siblings.ts). Hidden files are left out. Only
/// names are read.
#[tauri::command]
pub fn sibling_files(path: String, info: State<'_, &'static crate::AppInfo>) -> Vec<String> {
    let Some(entries) = Path::new(&path).parent().and_then(|dir| std::fs::read_dir(dir).ok()) else {
        return Vec::new();
    };
    let shows = |p: &Path| {
        let name = p.file_name().map(|n| n.to_string_lossy().to_lowercase()).unwrap_or_default();
        !name.starts_with('.') && info.extensions.iter().any(|e| name.ends_with(&e.to_lowercase()))
    };
    entries.flatten().map(|e| e.path()).filter(|p| shows(p) && p.is_file()).map(|p| p.to_string_lossy().into_owned()).collect()
}

/// The binaries a viewer may hand over to.
const VIEWERS: &[&str] = &["marq", "xaq", "jayq", "trisq", "hyqe", "cusq", "dirq", "maiqe"];

/// Where `bin` is installed: the first match on `PATH`.
fn find(bin: &str) -> Option<PathBuf> {
    if !VIEWERS.contains(&bin) {
        return None;
    }
    env::split_paths(&env::var_os("PATH")?).map(|dir| dir.join(bin)).find(|p| p.is_file())
}

/// Whether the viewer `bin` is installed, so that a button for it is worth showing.
#[tauri::command]
pub fn has_viewer(bin: &str) -> bool {
    find(bin).is_some()
}

/// Opens the file this window shows in the viewer `bin`, at `line` if given. The viewer runs on
/// its own: closing this window leaves it open.
#[tauri::command]
pub fn open_in_viewer(bin: &str, line: Option<u32>, viewer: State<'_, Viewer>) -> Result<(), String> {
    let exe = find(bin).ok_or_else(|| format!("{bin} is not installed"))?;
    let file = viewer.current().ok_or("No file is open.")?;
    let mut command = Command::new(exe);
    command.arg(file);
    if let Some(line) = line.filter(|n| *n > 0) {
        command.args(["--line", &line.to_string()]);
    }
    start(bin, command)
}

/// The file a relative link in `shown` leads to: it must exist and be a file. Absolute paths and
/// addresses (`https:`) are sorted out by the frontend.
fn link_target(shown: &Path, link: &str) -> Option<PathBuf> {
    if link.is_empty() || Path::new(link).is_absolute() {
        return None;
    }
    std::fs::canonicalize(shown.parent()?.join(link)).ok().filter(|p| p.is_file())
}

/// Whether the desktop would run `file` rather than show it: a program, a script, a launcher.
fn runs(file: &Path) -> bool {
    use std::os::unix::fs::PermissionsExt;
    let launcher = file.extension().is_some_and(|e| e.eq_ignore_ascii_case("desktop"));
    launcher || std::fs::metadata(file).is_ok_and(|m| m.permissions().mode() & 0o111 != 0)
}

/// Follows the link `link` (a relative path, decoded, without `#…`) of the file this window shows:
/// a Markdown file opens in Marq at the heading `anchor`, if Marq is installed; any other file, or
/// any file without Marq, in the program the desktop opens it with. Programs are not started.
#[tauri::command]
pub fn open_link(
    link: &str,
    anchor: Option<String>,
    app: tauri::AppHandle,
    viewer: State<'_, Viewer>,
) -> Result<(), String> {
    let shown = viewer.current().ok_or("No file is open.")?;
    let file = link_target(&shown, link).ok_or_else(|| format!("{link}: no such file"))?;
    if crate::md_annotate::is_markdown(&file)
        && let Some(exe) = find("marq")
    {
        let mut command = Command::new(exe);
        command.arg(&file);
        if let Some(anchor) = anchor.filter(|a| !a.is_empty()) {
            command.args(["--anchor", &anchor]);
        }
        return start("marq", command);
    }
    if runs(&file) {
        return Err(format!("{link}: a program, not opened"));
    }
    use tauri_plugin_opener::OpenerExt;
    app.opener().open_path(file.to_string_lossy(), None::<&str>).map_err(|e| format!("{link}: {e}"))
}

/// Starts `command` on its own: closing this window leaves it open.
fn start(bin: &str, mut command: Command) -> Result<(), String> {
    #[cfg(unix)]
    std::os::unix::process::CommandExt::process_group(&mut command, 0);
    command.stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null());
    let mut child = command.spawn().map_err(|e| format!("{bin}: {e}"))?;
    // Reaped in the background, so no zombie remains while this window stays open.
    std::thread::spawn(move || child.wait());
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_qiew_viewers() {
        assert_eq!(find("sh"), None);
        assert_eq!(find("../bin/sh"), None);
    }

    #[test]
    fn follows_relative_links_to_files_only() {
        let dir = env::temp_dir().join(format!("qiew-link-{}", std::process::id()));
        std::fs::create_dir_all(dir.join("sub")).unwrap();
        for file in ["deck.shoqe.md", "a.md", "sub/b.md", "run.sh"] {
            std::fs::write(dir.join(file), "x").unwrap();
        }
        let deck = dir.join("deck.shoqe.md");
        let real = |f: &str| std::fs::canonicalize(dir.join(f)).ok();
        assert_eq!(link_target(&deck, "a.md"), real("a.md"));
        assert_eq!(link_target(&deck, "sub/b.md"), real("sub/b.md"));
        assert_eq!(link_target(&dir.join("sub/b.md"), "../a.md"), real("a.md"));
        assert_eq!(link_target(&deck, "missing.md"), None);
        assert_eq!(link_target(&deck, "sub"), None, "a directory is no file");
        assert_eq!(link_target(&deck, ""), None);
        assert_eq!(link_target(&deck, dir.join("a.md").to_str().unwrap()), None, "absolute");
        assert_eq!(link_target(&deck, "file:a.md"), None, "no address");

        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(dir.join("run.sh"), std::fs::Permissions::from_mode(0o755)).unwrap();
        assert!(runs(&dir.join("run.sh")));
        assert!(!runs(&dir.join("a.md")));
        assert!(runs(Path::new("x.desktop")));
        let _ = std::fs::remove_dir_all(&dir);
    }
}
