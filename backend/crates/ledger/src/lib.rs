//! Pure accounting rules. No I/O: the server applies these inside SQL transactions.

/// Largest amount of a single operation: 1 000 000 EUR, in cents.
pub const MAX_AMOUNT: i64 = 100_000_000;

/// A strictly positive amount of cents, bounded by [`MAX_AMOUNT`].
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Amount(i64);

impl Amount {
    pub fn new(cents: i64) -> Option<Self> {
        (1..=MAX_AMOUNT).contains(&cents).then_some(Self(cents))
    }

    pub fn cents(self) -> i64 {
        self.0
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Account {
    /// What the parents have handed out.
    Allowance,
    /// What the parents have actually paid.
    Settlement,
    /// What the parents owe one child.
    Wallet,
}

/// Debit is positive, credit negative: the two postings always sum to zero.
pub type Postings = [(Account, i64); 2];

pub fn credit(amount: Amount) -> Postings {
    [(Account::Allowance, amount.0), (Account::Wallet, -amount.0)]
}

pub fn settlement(amount: Amount) -> Postings {
    [
        (Account::Wallet, amount.0),
        (Account::Settlement, -amount.0),
    ]
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Status {
    Requested,
    Approved,
    Settled,
    Rejected,
    Cancelled,
}

impl Status {
    pub fn as_str(self) -> &'static str {
        match self {
            Status::Requested => "requested",
            Status::Approved => "approved",
            Status::Settled => "settled",
            Status::Rejected => "rejected",
            Status::Cancelled => "cancelled",
        }
    }

    pub fn parse(s: &str) -> Option<Self> {
        [
            Status::Requested,
            Status::Approved,
            Status::Settled,
            Status::Rejected,
            Status::Cancelled,
        ]
        .into_iter()
        .find(|status| status.as_str() == s)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Action {
    Approve,
    Reject,
    Settle,
    Cancel,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Step {
    /// The request is already where the action leads: a retry, change nothing.
    Done,
    Move {
        to: Status,
        /// Cents to add to the wallet reservation, as a sign: +1, 0 or -1 times the amount.
        reserve: i64,
        /// Whether the money is now paid: post the settlement.
        pay: bool,
    },
}

/// `None` when the action is not allowed from this status.
pub fn step(from: Status, action: Action) -> Option<Step> {
    use Action::*;
    use Status::*;
    let go = |to, reserve, pay| Some(Step::Move { to, reserve, pay });
    match (action, from) {
        (Approve, Requested) => go(Approved, 1, false),
        (Reject, Requested) => go(Rejected, 0, false),
        (Settle, Approved) => go(Settled, -1, true),
        (Cancel, Requested) => go(Cancelled, 0, false),
        (Cancel, Approved) => go(Cancelled, -1, false),
        (Approve, Approved) | (Reject, Rejected) | (Settle, Settled) | (Cancel, Cancelled) => {
            Some(Step::Done)
        }
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn amounts_are_positive_and_bounded() {
        for bad in [i64::MIN, -1, 0, MAX_AMOUNT + 1] {
            assert_eq!(Amount::new(bad), None);
        }
        assert_eq!(Amount::new(MAX_AMOUNT).map(Amount::cents), Some(MAX_AMOUNT));
    }

    #[test]
    fn postings_balance() {
        let amount = Amount::new(2000).unwrap();
        for postings in [credit(amount), settlement(amount)] {
            assert_eq!(postings.iter().map(|p| p.1).sum::<i64>(), 0);
        }
    }

    #[test]
    fn settling_pays_once() {
        assert_eq!(step(Status::Settled, Action::Settle), Some(Step::Done));
        assert_eq!(step(Status::Requested, Action::Settle), None);
        assert_eq!(step(Status::Settled, Action::Cancel), None);
        assert_eq!(step(Status::Rejected, Action::Approve), None);
    }
}
