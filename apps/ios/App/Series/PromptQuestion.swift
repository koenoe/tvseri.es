import SwiftUI

/// The Seen-before question on one line, as the web's `PromptCard`: a long
/// series name is cut, never "Seen" or "before?", so the card keeps its
/// width and Not now stays inside it. The server's question is split around
/// the series' name; without the name in it, the whole question is cut at
/// its end. `wraps`: the whole question over as many lines as it needs
/// (the largest text sizes).
struct PromptQuestion: View {
    let question: String
    let title: String
    var wraps = false
    var weight: Font.Weight = .semibold

    var body: some View {
        Group {
            if wraps {
                Text(question)
                    .fixedSize(horizontal: false, vertical: true)
            } else if let parts {
                HStack(spacing: 0) {
                    Text(parts.head).fixedSize()
                    Text(parts.name).truncationMode(.tail)
                    Text(parts.tail).fixedSize()
                }
            } else {
                Text(question).truncationMode(.tail)
            }
        }
        .kitFont(.bodySm, weight: weight)
        .foregroundStyle(.white)
        .lineLimit(wraps ? nil : 1)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(question)
        .accessibilityAddTraits(.isHeader)
    }

    /// "Seen", " The Bear", " before?": the spaces go to the start of the
    /// next part (a line's end drops its spaces), unbreakable, so the cut
    /// name keeps its space before "before?".
    private var parts: (head: String, name: String, tail: String)? {
        guard !title.isEmpty, let range = question.range(of: title) else { return nil }
        let head = String(question[..<range.lowerBound])
        let trimmed = head.trimmingCharacters(in: .whitespaces)
        let space = "\u{00A0}"
        let name = (head.count > trimmed.count ? space : "") + title
        let tail = String(question[range.upperBound...])
        let tailTrimmed = tail.drop { $0 == " " }
        return (trimmed, name, (tail.count > tailTrimmed.count ? space : "") + tailTrimmed)
    }
}
