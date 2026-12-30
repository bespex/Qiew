//! What a page or component shown in a preview frame (Hyqe, Trisq) may read from disk. The preview
//! runs scripts and reaches the network, so whatever it can read it can also send away.
//!
//! - A file belongs to the nearest directory above it that looks like a project (so `../css/x.css`
//!   works), else to its own.
//! - Without a project, a file lying directly in a folder that holds all sorts of things (the home
//!   directory, the downloads, the temporary files) gets only itself and the folder a browser
//!   saves beside a page (`page_files/`).
//! - Hidden files and folders (`.ssh`, `.env`, `.git`) are never handed out, except for the hidden
//!   folders the shown file itself lies in (`project/.scratch/draft/page.html` gets its images).

use std::env;
use std::fs;
use std::path::{Component, Path, PathBuf};

/// Endings of the folder saved beside a page, after the page's name without its extension.
const BESIDE: &[&str] = &["_files", "-Dateien"];

#[derive(Clone, Debug)]
pub struct Scope {
    entry: PathBuf,
    root: PathBuf,
    /// The whole of `root` may be read, not only the entry and what was saved beside it.
    whole: bool,
}

impl Scope {
    /// The scope of the file shown; `entry` is a canonical path.
    pub fn of(entry: &Path) -> Self {
        Self::with(entry, &shared_folders())
    }

    fn with(entry: &Path, shared: &[PathBuf]) -> Self {
        let dir = entry.parent().unwrap_or(Path::new("/"));
        let is_shared = |d: &Path| d.parent().is_none() || shared.iter().any(|s| s == d);
        let project = dir
            .ancestors()
            .take_while(|d| !is_shared(d))
            .find(|d| d.join("package.json").is_file() || d.join(".git").exists());
        Self {
            entry: entry.to_path_buf(),
            root: project.unwrap_or(dir).to_path_buf(),
            whole: project.is_some() || !is_shared(dir),
        }
    }

    /// The directory that relative addresses and project aliases start from.
    pub fn root(&self) -> &Path {
        &self.root
    }

    /// Whether `file` (a canonical path) may be handed out; else why not, in words for the preview.
    pub fn check(&self, file: &Path, app: &str) -> Result<(), String> {
        if file == self.entry {
            return Ok(());
        }
        let Ok(relative) = file.strip_prefix(&self.root) else {
            return Err(format!("{} is outside of {}, the folder {app} shows files from.", file.display(), self.root.display()));
        };
        // The hidden folders the file shown lies in itself are no secret from it.
        let own = self.entry.parent().and_then(|d| d.strip_prefix(&self.root).ok()).unwrap_or(Path::new(""));
        let beyond = relative.components().zip(own.components()).take_while(|(a, b)| a == b).count();
        if relative.components().skip(beyond).any(|c| matches!(c, Component::Normal(n) if n.to_string_lossy().starts_with('.'))) {
            return Err(format!("{} is hidden; {app} does not show hidden files to a preview.", file.display()));
        }
        if self.whole || self.saved_beside(relative) {
            return Ok(());
        }
        Err(format!(
            "{}: {app} shows no other files from {}. Move the file and what it needs into a folder of their own.",
            file.display(),
            self.root.display()
        ))
    }

    fn saved_beside(&self, relative: &Path) -> bool {
        let stem = self.entry.file_stem().unwrap_or_default().to_string_lossy().into_owned();
        let mut parts = relative.components();
        let first = parts.next().map(|c| c.as_os_str().to_string_lossy().into_owned());
        parts.next().is_some() && first.is_some_and(|f| BESIDE.iter().any(|end| f == format!("{stem}{end}")))
    }
}

/// Folders that hold files of every origin: nothing lying there belongs together by that alone.
fn shared_folders() -> Vec<PathBuf> {
    let home = env::var_os("HOME").map(PathBuf::from);
    let mut folders = vec![env::temp_dir(), PathBuf::from("/tmp"), PathBuf::from("/var/tmp")];
    if let Some(home) = &home {
        folders.extend([home.clone(), home.join("Downloads")]);
        folders.extend(home.parent().map(Path::to_path_buf));
        folders.extend(download_folder(home));
    }
    folders.into_iter().map(|f| fs::canonicalize(&f).unwrap_or(f)).collect()
}

/// The download folder under its name in the user's language (xdg-user-dirs).
fn download_folder(home: &Path) -> Option<PathBuf> {
    let config = env::var_os("XDG_CONFIG_HOME").map(PathBuf::from).unwrap_or_else(|| home.join(".config"));
    let dirs = fs::read_to_string(config.join("user-dirs.dirs")).ok()?;
    let value = dirs.lines().find_map(|l| l.trim().strip_prefix("XDG_DOWNLOAD_DIR="))?.trim_matches('"');
    Some(match value.strip_prefix("$HOME") {
        Some(rest) => home.join(rest.trim_start_matches('/')),
        None => PathBuf::from(value),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A home directory with files in it, and the scope of `entry` there.
    fn scope(name: &str, files: &[&str], entry: &str) -> (PathBuf, Scope) {
        let home = env::temp_dir().join(format!("qiew-scope-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&home);
        for file in files.iter().chain([&entry]) {
            let path = home.join(file);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(path, "x").unwrap();
        }
        let home = fs::canonicalize(home).unwrap();
        let scope = Scope::with(&home.join(entry), &[home.clone(), home.join("Downloads")]);
        (home, scope)
    }

    fn may(home: &Path, scope: &Scope, file: &str) -> bool {
        scope.check(&home.join(file), "Hyqe").is_ok()
    }

    #[test]
    fn a_file_in_a_shared_folder_gets_only_itself_and_what_was_saved_beside_it() {
        for (name, at) in [("home", ""), ("downloads", "Downloads/")] {
            let (home, s) = scope(name, &[], &format!("{at}page.html"));
            assert!(may(&home, &s, &format!("{at}page.html")));
            assert!(may(&home, &s, &format!("{at}page_files/a.js")));
            assert!(may(&home, &s, &format!("{at}page-Dateien/a.css")));
            assert!(!may(&home, &s, &format!("{at}other.txt")));
            assert!(!may(&home, &s, &format!("{at}sub/a.js")));
            assert!(!may(&home, &s, &format!("{at}page_files")));
            assert!(!may(&home, &s, ".ssh/id_ed25519"));
            let _ = fs::remove_dir_all(home);
        }
    }

    #[test]
    fn a_folder_of_its_own_is_open_except_for_what_is_hidden() {
        let (home, s) = scope("own", &[], "Downloads/site/index.html");
        assert!(may(&home, &s, "Downloads/site/css/a.css"));
        assert!(!may(&home, &s, "Downloads/site/.env"));
        assert!(!may(&home, &s, "Downloads/site/.git/config"));
        assert!(!may(&home, &s, "Downloads/other.txt"));
        let _ = fs::remove_dir_all(home);
    }

    #[test]
    fn a_project_is_open_from_its_top() {
        let (home, s) = scope("project", &["app/package.json"], "app/pages/index.html");
        assert_eq!(s.root(), home.join("app"));
        assert!(may(&home, &s, "app/css/a.css"));
        assert!(!may(&home, &s, "app/.env"));
        assert!(!may(&home, &s, "other.txt"));
        let _ = fs::remove_dir_all(home);
    }

    #[test]
    fn a_draft_in_a_hidden_folder_of_a_project_gets_what_lies_beside_it() {
        let (home, s) = scope("draft", &["app/package.json"], "app/.scratch/draft/index.html");
        assert!(may(&home, &s, "app/.scratch/draft/assets/a.png"));
        assert!(may(&home, &s, "app/css/a.css"));
        assert!(!may(&home, &s, "app/.env"));
        assert!(!may(&home, &s, "app/.git/config"));
        assert!(!may(&home, &s, "app/.scratch/draft/.env"));
        let _ = fs::remove_dir_all(home);
    }

    #[test]
    fn a_hidden_file_can_be_shown_but_opens_nothing_hidden() {
        let (home, s) = scope("hidden", &[], ".cache/x/.page.html");
        assert!(may(&home, &s, ".cache/x/.page.html"));
        assert!(may(&home, &s, ".cache/x/a.js"));
        assert!(!may(&home, &s, ".cache/x/.secret"));
        let _ = fs::remove_dir_all(home);
    }
}
