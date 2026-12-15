import SwiftUI

/// Pill search/filter field shared across Library Filter, Settings' Popular
/// services, CountryPicker, and Welcome's Services step — matching Welcome's
/// capsule search field (capsule radius, 16 pt search glyph, bodySm type,
/// focus rim, and `xmark.circle.fill` clear button).
struct ProfileLibraryFindField: View {
    let title: String
    var prompt: String?
    @Binding var query: String
    var findFocus: FocusState<Bool>.Binding
    var onSubmitQuery: (String) -> Void

    var body: some View {
        let placeholder = prompt ?? "Find in \(title)"
        HStack(spacing: Spacing.s8) {
            GlyphIcon(glyph: .search16, size: 16)
                .foregroundStyle(.white.opacity(0.6))
                .accessibilityHidden(true)

            TextField(
                "",
                text: $query,
                prompt: Text(verbatim: placeholder).foregroundStyle(.white.opacity(0.55))
            )
            .kitFont(.bodySm)
            .foregroundStyle(.white)
            .tint(.white)
            .submitLabel(.search)
            .focused(findFocus)
            .autocorrectionDisabled()
            .textInputAutocapitalization(.never)

            if !query.isEmpty {
                Button {
                    query = ""
                    onSubmitQuery("")
                } label: {
                    Image(systemName: "xmark.circle.fill")
                        .font(.system(size: 17))
                        .foregroundStyle(.white.opacity(0.6))
                        .frame(width: 36, height: 36)
                        .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Clear search")
            }
        }
        .padding(.leading, Spacing.s16)
        .padding(.trailing, query.isEmpty ? Spacing.s16 : Spacing.s4)
        .frame(height: 44)
        .background(.white.opacity(0.06), in: .capsule)
        .overlay {
            Capsule()
                .strokeBorder(.white.opacity(findFocus.wrappedValue ? 0.35 : 0.14), lineWidth: 1)
        }
    }
}
