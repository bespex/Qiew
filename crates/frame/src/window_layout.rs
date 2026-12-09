//! Initial window placement: centred in the work area (without panels and
//! taskbars) of the monitor under the mouse pointer, using 95 % of its height
//! and a portrait reading width derived from that height – or the width an
//! app asks for, where the document has a width of its own. An app that shows
//! something wide (Shoqe's slides) opens as a screen instead ([`Shape::Screen`]).

use std::sync::OnceLock;
use std::time::Duration;

use tauri::{Monitor, PhysicalPosition, PhysicalSize, WebviewWindow};

use crate::launch::Placement;

/// Share of the work area's height the whole window (incl. title bar) uses.
const HEIGHT_SHARE: f64 = 0.95;
/// Width relative to height. 0.9 leaves room for the 750 px reading column
/// plus margins even on 1080p screens; A4 (0.71) would squeeze it there.
const ASPECT: f64 = 0.9;
/// Never wider than this share of the work area (e.g. on portrait screens).
const MAX_WIDTH_SHARE: f64 = 0.95;
/// A window opened as a screen keeps this share of the work area free on every side.
const SCREEN_MARGIN: f64 = 0.10;

/// How an app's window opens.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Shape {
    /// Portrait, for reading: the default.
    Reading,
    /// Like the screen it is on, with a margin of [`SCREEN_MARGIN`] on every side (Shoqe).
    Screen,
}

static SHAPE: OnceLock<Shape> = OnceLock::new();

/// Says how the app's window opens; call it before the window is shown (in `run`).
pub fn open_as(shape: Shape) {
    let _ = SHAPE.set(shape);
}

fn shape() -> Shape {
    *SHAPE.get().unwrap_or(&Shape::Reading)
}

/// Outer size of a window opened as a screen in a work area of `area_w` × `area_h`.
fn screen_size(area_w: f64, area_h: f64) -> (f64, f64) {
    let keep = 1.0 - 2.0 * SCREEN_MARGIN;
    ((area_w * keep).round(), (area_h * keep).round())
}

fn target_monitor(window: &WebviewWindow) -> Option<Monitor> {
    window
        .cursor_position()
        .ok()
        .and_then(|p| window.monitor_from_point(p.x, p.y).ok().flatten())
        .or_else(|| window.current_monitor().ok().flatten())
        .or_else(|| window.primary_monitor().ok().flatten())
}

/// Height taken by the system frame (title bar, borders); 0 while unknown.
fn frame_height(window: &WebviewWindow) -> u32 {
    match (window.outer_size(), window.inner_size()) {
        (Ok(outer), Ok(inner)) => outer.height.saturating_sub(inner.height),
        _ => 0,
    }
}

/// Places the hidden window, shows it, and places it once more as soon as the
/// window manager has added its frame: on X11 the title bar height is only
/// known after mapping, so the first pass can only guess it as 0.
///
/// `width` is the content width in logical pixels, if the app has one in
/// mind; else the reading width is used. `placement` (the command line's
/// `--geometry`) overrules size, position or both.
pub fn place_and_show(window: &WebviewWindow, width: Option<f64>, placement: Option<Placement>) {
    place(window, width, placement);
    let _ = window.show();

    let window = window.clone();
    std::thread::spawn(move || {
        for _ in 0..25 {
            std::thread::sleep(Duration::from_millis(20));
            if frame_height(&window) > 0 {
                let w = window.clone();
                let _ = window.run_on_main_thread(move || place(&w, width, placement));
                return;
            }
        }
    });
}

fn place(window: &WebviewWindow, preferred: Option<f64>, placement: Option<Placement>) {
    let placement = placement.unwrap_or_default();
    let Some(monitor) = target_monitor(window) else {
        let _ = window.center();
        apply(window, placement);
        return;
    };
    let area = monitor.work_area();
    let (area_w, area_h) = (area.size.width as f64, area.size.height as f64);

    let scale = window.scale_factor().unwrap_or(1.0);
    let (width, outer_h) = if shape() == Shape::Screen && preferred.is_none() {
        screen_size(area_w, area_h)
    } else {
        let outer_h = (area_h * HEIGHT_SHARE).round();
        (preferred.map_or(outer_h * ASPECT, |w| w * scale).min(area_w * MAX_WIDTH_SHARE).round(), outer_h)
    };
    let inner_h = outer_h - frame_height(window) as f64;

    let size = placement.size.unwrap_or(PhysicalSize::new(width as u32, inner_h as u32));
    let _ = window.set_size(size);
    // Centred, with the size it now has, unless a position was given.
    let _ = window.set_position(placement.position.unwrap_or(PhysicalPosition::new(
        area.position.x + ((area_w - size.width as f64) / 2.0) as i32,
        area.position.y + ((area_h - size.height as f64 - frame_height(window) as f64) / 2.0) as i32,
    )));
}

/// Moves and sizes a window as far as `placement` says.
pub fn apply(window: &WebviewWindow, placement: Placement) {
    if let Some(size) = placement.size {
        let _ = window.set_size(size);
    }
    if let Some(position) = placement.position {
        let _ = window.set_position(position);
    }
}

/// Gives a window that is already shown another content width (logical
/// pixels), keeping its height and centring it horizontally in the work area.
pub fn set_width(window: &WebviewWindow, width: f64) {
    if window.is_maximized().unwrap_or(false) || window.is_fullscreen().unwrap_or(false) {
        return;
    }
    let (Some(monitor), Ok(position), Ok(size), Ok(outer)) =
        (window.current_monitor().ok().flatten(), window.outer_position(), window.inner_size(), window.outer_size())
    else {
        return;
    };
    let area = monitor.work_area();
    let area_w = area.size.width as f64;
    let frame_w = outer.width.saturating_sub(size.width) as f64;
    let width = (width * window.scale_factor().unwrap_or(1.0)).min(area_w * MAX_WIDTH_SHARE - frame_w).round();

    let _ = window.set_size(PhysicalSize::new(width as u32, size.height));
    let _ = window.set_position(PhysicalPosition::new(
        area.position.x + ((area_w - width - frame_w) / 2.0) as i32,
        position.y,
    ));
}

/// Outer position and inner size of a window, to put it back later.
#[derive(Clone, Copy)]
pub struct Geometry {
    position: PhysicalPosition<i32>,
    size: PhysicalSize<u32>,
}

/// Stretches the window over the full width of its monitor's work area,
/// keeping height and vertical position. Returns the previous geometry, or
/// None if nothing was changed (maximized window, unknown monitor).
pub fn widen(window: &WebviewWindow) -> Option<Geometry> {
    if window.is_maximized().unwrap_or(false) {
        return None;
    }
    let monitor = window.current_monitor().ok().flatten()?;
    let area = monitor.work_area();
    let position = window.outer_position().ok()?;
    let size = window.inner_size().ok()?;
    let frame_w = window.outer_size().ok()?.width.saturating_sub(size.width);

    let _ = window.set_size(PhysicalSize::new(area.size.width.saturating_sub(frame_w), size.height));
    let _ = window.set_position(PhysicalPosition::new(area.position.x, position.y));
    Some(Geometry { position, size })
}

/// Puts the window back. The position is only set once the old size has
/// arrived: while the window still spans the full width, the window manager
/// would push it back to the left edge. A remaining offset (frame handling of
/// the window manager) is corrected once.
pub fn restore(window: &WebviewWindow, geometry: Geometry) {
    let _ = window.set_size(geometry.size);
    let window = window.clone();
    std::thread::spawn(move || {
        for _ in 0..25 {
            if window.inner_size().map(|s| s == geometry.size).unwrap_or(false) {
                break;
            }
            std::thread::sleep(Duration::from_millis(20));
        }
        move_to(&window, geometry.position);
        std::thread::sleep(Duration::from_millis(150));
        if let Ok(actual) = window.outer_position() {
            if actual != geometry.position {
                let target = geometry.position;
                move_to(&window, PhysicalPosition::new(2 * target.x - actual.x, 2 * target.y - actual.y));
            }
        }
    });
}

fn move_to(window: &WebviewWindow, position: PhysicalPosition<i32>) {
    let w = window.clone();
    let _ = window.run_on_main_thread(move || {
        let _ = w.set_position(position);
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_screen_window_keeps_a_tenth_free_on_every_side() {
        assert_eq!(screen_size(1920.0, 1050.0), (1536.0, 840.0));
        assert_eq!(screen_size(2560.0, 1400.0), (2048.0, 1120.0));
    }
}
