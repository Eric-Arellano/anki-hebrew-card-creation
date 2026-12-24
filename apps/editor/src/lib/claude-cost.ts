// What one call to Claude costs, beside each button that makes one. Measured with `pnpm eval` at
// the app's effort on 2026-12-21: on average $0.013 for suggestions, $0.015 for the check and $0.022
// for a verb's meanings, so one estimate fits all three. Measure again after changing the model, its
// effort or a prompt.
// Dollars, since a learner anywhere reads them, and a tilde, since it is an estimate.
// *Rejected: `~1¢`, because the cent sign is less familiar outside the US; and a range, because
// it is wider for little more meaning.*
export const CLAUDE_CALL_COST = '~$0.02';
