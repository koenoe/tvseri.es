/// What the shell's sign-in overlays hold: the no-scene card ("Sign in":
/// Apple, then the line) or the other ways' list.
enum SignInOverlay: Equatable {
    case signIn
    case otherWays
}
