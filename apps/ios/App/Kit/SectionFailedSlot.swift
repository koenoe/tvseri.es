import SwiftUI

/// A section that failed (Home's, Discover's, a landing's), as the web's
/// `SectionError` over its placeholder: the failed ghost holds at least the
/// section's loading height and the row's card (`RetryLine` `.row`) lies
/// over it, 16 in from its edges. Where the card is taller than that (a
/// stacked card in a 120 pt slot), the slot grows to the card instead of
/// clipping it. `fills`: the slot takes the box it is given (an overlay on
/// the section's hidden skeleton). `inset`: the page's margin, off where the
/// section's container already keeps it.
struct SectionFailedSlot: View {
    let title: String
    var height: CGFloat = 0
    var cornerRadius: CGFloat = 16
    var fills = false
    var inset = true
    let retry: () async -> Void

    var body: some View {
        RetryLine(message: .sectionUnavailable(title), look: .row, retry: retry)
            .padding(Spacing.s16)
            .frame(maxWidth: .infinity, minHeight: height, maxHeight: fills ? .infinity : nil)
            .background {
                Ghost(shape: RoundedRectangle(cornerRadius: cornerRadius), look: .failed)
            }
            .padding(.horizontal, inset ? Spacing.page : 0)
    }
}
