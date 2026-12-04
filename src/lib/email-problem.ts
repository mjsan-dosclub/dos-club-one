/** What to tell a college admin when an invite email could not be sent. Reasons come from the email module; no addresses, keys or provider text are ever shown. */
export function emailProblemText(reason?: string): string {
  switch (reason) {
    case "not_configured":
      return "Email is not set up on this server yet.";
    case "rejected":
      return "The email provider refused the message (for example an address or sender problem).";
    case "rate_limited":
      return "The email service is limiting how fast we send right now.";
    case "suppressed":
      return "This address bounced earlier or reported our email as spam, so we no longer send to it.";
    case "unavailable":
      return "The email provider could not be reached.";
    case "not_on_test_list":
      return "This address is not on the test list, and this is not the live site.";
    default:
      return "The email could not be sent.";
  }
}
