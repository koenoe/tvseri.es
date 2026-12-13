/// The line under Apple's button.
public enum OtherWaysLine: Sendable, Equatable {
    /// No other way: no line.
    case none
    /// One other way: the line names it and opens it, no sheet.
    case one(SignInWay)
    /// Two or more: the line opens the sheet listing them.
    case list([SignInWay])
}
