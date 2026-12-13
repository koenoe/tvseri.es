import UIKit

/// A context menu's text on the iPhone Duo (iOS 27.2): every key's title is
/// one line at the default type size (owner, 12 Dec), and detail rides in
/// its second line. The column is read off the real menu
/// (`ContextMenuTests`): 250 pt wide, its titles from 63 pt in to 23 pt
/// before its edge.
enum MenuText {
    /// The title column at the default type size (Large).
    static let column: CGFloat = 161

    /// `text`'s width in `style` at `size` (the reader's own when nil).
    static func width(_ text: String, style: UIFont.TextStyle = .body, size: UIContentSizeCategory? = nil) -> CGFloat {
        let traits = size.map { UITraitCollection(preferredContentSizeCategory: $0) }
        let font = UIFont.preferredFont(forTextStyle: style, compatibleWith: traits)
        return ceil((text as NSString).size(withAttributes: [.font: font]).width)
    }

    /// Whether `text` fits the column on one line.
    static func fits(_ text: String, style: UIFont.TextStyle = .body, size: UIContentSizeCategory? = nil) -> Bool {
        width(text, style: style, size: size) <= column
    }

    /// A mark's second line: the code, with the episode's title where both
    /// fit ("S02E02 · Fallen").
    static func episodeLine(code: String, title: String?) -> String {
        guard let title, !title.isEmpty else { return code }
        let both = "\(code) · \(title)"
        return fits(both, style: .subheadline) ? both : code
    }
}
