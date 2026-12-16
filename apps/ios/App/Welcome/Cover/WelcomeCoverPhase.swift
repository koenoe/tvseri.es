/// Where the cover's answer stands: every piece of the cover (the step, its
/// bars, the ground, the wordmark) reads this one state, so the failed
/// screen, Try again's skeleton and the landed step stand in one frame.
enum WelcomeCoverPhase {
    case loading, failed, loaded
}
