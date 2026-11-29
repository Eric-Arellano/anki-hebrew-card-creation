// What one call to Claude costs, beside each button that makes one. Measured with `npm run eval`
// at the app's effort on 2026-11-29: from $0.008 to $0.015 a call across the check, a verb's
// meanings and suggestions, so one estimate fits all three. Measure again after changing the
// model, its effort or a prompt.
// Dollars, since a learner anywhere reads them, and a tilde, since it is an estimate.
// *Rejected: `~1¢`, because the cent sign is less familiar outside the US; and a range, because
// it is wider for little more meaning.*
export const CLAUDE_CALL_COST = '~$0.01';
