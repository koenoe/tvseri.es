import SwiftUI

/// A Home section that failed, as the web's `SectionError` over its
/// placeholder: the failed ghost holds at least the section's loading height
/// and the row's card (`RetryLine` `.row`) lies over it, 16 in from its edges.
/// Where the card is taller than that (a stacked card in a 120 pt slot), the
/// slot grows to the card instead of clipping it. `fills`: the slot takes the
/// box it is given (an overlay on the section's hidden skeleton).
struct HomeFailedSlot: View {
    let title: String
    var height: CGFloat = 0
    var cornerRadius: CGFloat = 16
    var fills = false
    let retry: () -> Void

    var body: some View {
        RetryLine(message: .homeSectionUnavailable(title), look: .row, retry: retry)
            .padding(Spacing.s16)
            .frame(maxWidth: .infinity, minHeight: height, maxHeight: fills ? .infinity : nil)
            .background {
                Ghost(shape: RoundedRectangle(cornerRadius: cornerRadius), look: .failed)
            }
            .padding(.horizontal, Spacing.page)
    }
}
