/// What the shell's sign-in overlays hold: the no-scene prompt ("Sign in":
/// Apple, then every other way as a row) or the scene line's list of the
/// other ways.
enum SignInOverlay: Equatable {
    case signIn
    case otherWays
}
