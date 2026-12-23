//! Started from a terminal, an app must not print warnings about something its user cannot place:
//! GTK and WebKit each do so when the desktop's accessibility bus cannot be reached (its socket can
//! vanish under a running session). Screen readers cannot work then anyway, so both are told not to
//! try. With a reachable bus nothing is changed.

use std::os::unix::net::UnixStream;
use std::process::Command;

/// To be called before GTK starts and while the process still has only one thread.
pub fn quiet_if_unreachable() {
    let Some(address) = bus_address() else { return };
    if reachable(&address) {
        return;
    }
    // SAFETY: no other thread exists yet that could read the environment.
    unsafe {
        std::env::set_var("NO_AT_BRIDGE", "1"); // GTK
        std::env::set_var("WEBKIT_A11Y_BUS_ADDRESS", ""); // the web process
    }
}

/// Where GTK and WebKit would connect to; `None` if that cannot be told.
fn bus_address() -> Option<String> {
    if let Ok(address) = std::env::var("AT_SPI_BUS_ADDRESS") {
        if !address.is_empty() {
            return Some(address);
        }
    }
    // A process of its own: asking over D-Bus from here would start a thread.
    let reply = Command::new("gdbus")
        .args(["call", "--session", "--timeout", "2", "--dest", "org.a11y.Bus"])
        .args(["--object-path", "/org/a11y/bus", "--method", "org.a11y.Bus.GetAddress"])
        .output()
        .ok()?;
    if !reply.status.success() {
        return None;
    }
    // ('unix:path=/run/user/1000/at-spi/bus_0,guid=…',)
    String::from_utf8(reply.stdout).ok()?.split('\'').nth(1).map(str::to_owned)
}

/// Only a socket file that refuses the connection counts as unreachable; other kinds of address
/// are left to the libraries.
fn reachable(address: &str) -> bool {
    match address.strip_prefix("unix:path=") {
        Some(rest) => UnixStream::connect(rest.split([',', ';']).next().unwrap_or(rest)).is_ok(),
        None => true,
    }
}

#[cfg(test)]
mod tests {
    use super::reachable;
    use std::os::unix::net::UnixListener;

    #[test]
    fn tells_a_listening_socket_from_a_missing_one() {
        let path = std::env::temp_dir().join(format!("qiew-a11y-{}", std::process::id()));
        let address = format!("unix:path={},guid=0", path.display());
        assert!(!reachable(&address));
        let listener = UnixListener::bind(&path).unwrap();
        assert!(reachable(&address));
        drop(listener);
        std::fs::remove_file(&path).unwrap();
    }

    #[test]
    fn leaves_other_addresses_alone() {
        assert!(reachable("unix:abstract=/tmp/dbus-x,guid=0"));
    }
}
