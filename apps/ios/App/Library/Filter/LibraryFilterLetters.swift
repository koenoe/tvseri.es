import SwiftUI

/// A shelf sorted A–Z: "From letter" in its Filter sheet, under Sort
/// (ACTION-AUDIT LB29: a page's jump is its Filter sheet's, never an inline
/// rail). Each letter is a full 44 pt square; the picked one is lit, and
/// picking it again shows them all.
struct LibraryFilterLetters: View {
    let letters: [String]
    let active: String?
    let onPick: (String?) -> Void

    private static let columns = [GridItem(.adaptive(minimum: 44, maximum: 56), spacing: Spacing.s4)]

    var body: some View {
        LazyVGrid(columns: Self.columns, alignment: .leading, spacing: Spacing.s4) {
            ForEach(letters, id: \.self) { letter in
                let selected = active?.lowercased() == letter.lowercased()
                Button {
                    onPick(selected ? nil : letter)
                } label: {
                    Text(letter.uppercased())
                        .kitFont(.body, weight: selected ? .semibold : .regular)
                        .foregroundStyle(selected ? Color.ink : .white)
                        .frame(maxWidth: .infinity, minHeight: 44)
                        .background(selected ? Color.white : .white.opacity(0.06), in: .rect(cornerRadius: 10))
                        .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("From \(letter.uppercased())")
                .accessibilityAddTraits(selected ? .isSelected : [])
            }
        }
        .padding(.horizontal, Spacing.s4)
    }
}
