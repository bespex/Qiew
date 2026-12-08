//! Keeps the screen on while a presentation is shown in full screen (KONZEPT.md, 3): the desktop's
//! screensaver is asked over D-Bus (`org.freedesktop.ScreenSaver.Inhibit`, which GNOME, KDE,
//! Cinnamon, Xfce and others offer). The request holds as long as the connection that made it, so
//! it ends at the latest when Shoqe does.

use std::sync::Mutex;

use tauri::State;

/// The connection that asked, with the cookie to take the request back.
#[derive(Default)]
pub struct Inhibit(Mutex<Option<Held>>);

#[cfg(target_os = "linux")]
type Held = (zbus::blocking::Connection, u32);
#[cfg(not(target_os = "linux"))]
type Held = ();

#[cfg(target_os = "linux")]
const SERVICE: (&str, &str, &str) = ("org.freedesktop.ScreenSaver", "/org/freedesktop/ScreenSaver", "org.freedesktop.ScreenSaver");

#[cfg(target_os = "linux")]
fn ask() -> zbus::Result<Held> {
    let (dest, path, iface) = SERVICE;
    let conn = zbus::blocking::Connection::session()?;
    let reply = conn.call_method(Some(dest), path, Some(iface), "Inhibit", &("Shoqe", "Presentation"))?;
    let cookie: u32 = reply.body().deserialize()?;
    Ok((conn, cookie))
}

#[cfg(target_os = "linux")]
fn release((conn, cookie): Held) {
    let (dest, path, iface) = SERVICE;
    let _ = conn.call_method(Some(dest), path, Some(iface), "UnInhibit", &(cookie,));
}

/// `on`: no screensaver until called with `false`. Without such a service it does nothing; the
/// presentation runs all the same.
#[tauri::command(async)]
pub fn keep_screen_on(on: bool, state: State<'_, Inhibit>) -> Result<(), String> {
    let mut held = state.0.lock().unwrap();
    #[cfg(target_os = "linux")]
    {
        if on && held.is_none() {
            *held = Some(ask().map_err(|e| format!("screensaver: {e}"))?);
        } else if !on && let Some(h) = held.take() {
            release(h);
        }
    }
    #[cfg(not(target_os = "linux"))]
    {
        *held = on.then_some(());
    }
    Ok(())
}

#[cfg(all(test, target_os = "linux"))]
mod tests {
    use super::*;

    /// Talks to the desktop's real screensaver: `cargo test -p shoqe -- --ignored`.
    #[test]
    #[ignore]
    fn asks_the_screensaver_and_takes_it_back() {
        let held = ask().expect("org.freedesktop.ScreenSaver answers");
        assert!(held.1 > 0, "a cookie");
        release(held);
    }
}
