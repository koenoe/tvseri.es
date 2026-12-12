import SwiftUI

/// A toy's own label ("Connected by", "What's on"): the boards'
/// `k-meta-item k-overline k-c-60`, its 14 pt icon 6 from the overline words.
struct ToyLabel: View {
    private let icon: Glyph?
    private let systemName: String?
    let title: String

    init(icon: Glyph, title: String) {
        self.icon = icon
        self.systemName = nil
        self.title = title
    }

    init(systemName: String, title: String) {
        self.icon = nil
        self.systemName = systemName
        self.title = title
    }

    var body: some View {
        Group {
            if let systemName {
                IconLine(systemName: systemName, size: 16, font: .overline) { words }
            } else {
                IconLine(icon, size: icon?.pointSize ?? 0, font: .overline) { words }
            }
        }
        .foregroundStyle(.white.opacity(0.6))
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }

    private var words: some View {
        Text(verbatim: title)
            .kitFont(.overline)
            .textCase(.uppercase)
            .lineLimit(1)
    }
}
