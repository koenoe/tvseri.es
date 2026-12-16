import Foundation

/// The server joins a line's parts with " · ". Where the line wraps, the dot
/// stays with the part before it, so no line starts with a separator: an
/// unbreakable space before the dot, an ordinary one after it.
public enum MiddleDot {
    public static func keptWithPartBefore(_ line: String) -> String {
        line.replacing(" · ", with: "\u{00A0}· ")
    }
}
