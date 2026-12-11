//! A brake on the two calls anyone can make without a token.

use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

/// Fixed window, in memory.
// shortcut: one budget for everybody; count per client address once strangers could starve each other.
#[derive(Clone)]
pub struct Limit {
    max: u32,
    window: Duration,
    state: Arc<Mutex<(Instant, u32)>>,
}

impl Limit {
    pub fn new(max: u32, window: Duration) -> Self {
        let state = Arc::new(Mutex::new((Instant::now(), 0)));
        Self { max, window, state }
    }

    pub fn allow(&self) -> bool {
        let mut state = self.state.lock().unwrap_or_else(|e| e.into_inner());
        if state.0.elapsed() >= self.window {
            *state = (Instant::now(), 0);
        }
        state.1 = state.1.saturating_add(1);
        state.1 <= self.max
    }
}
