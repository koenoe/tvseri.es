import SwiftUI

/// The grids' search on the cover's foot: a glass field beside the step's
/// capsule.
struct WelcomeSearchPill: View {
    @Bindable var search: WelcomeGridSearch
    let prompt: String
    let height: CGFloat
    var focus: FocusState<Bool>.Binding

    var body: some View {
        HStack(spacing: Spacing.s8) {
            GlyphIcon(glyph: .search16, size: 16)
                .foregroundStyle(.white.opacity(0.6))
                .accessibilityHidden(true)
            TextField("", text: $search.query, prompt: Text(verbatim: prompt).foregroundStyle(.white.opacity(0.55)))
                .kitFont(.bodySm)
                .foregroundStyle(.white)
                .tint(.white)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .submitLabel(.search)
                .onSubmit { search.blur() }
                .focused(focus)
            if !search.query.isEmpty {
                Button("Clear search", systemImage: "xmark.circle.fill") { search.query = "" }
                    .labelStyle(.iconOnly)
                    .font(.system(size: 17))
                    .foregroundStyle(.white.opacity(0.6))
                    .frame(width: max(44, height), height: max(44, height))
                    .contentShape(.rect)
                    .buttonStyle(.plain)
            }
        }
        .padding(.leading, Spacing.s16)
        .padding(.trailing, search.query.isEmpty ? Spacing.s16 : Spacing.s2)
        .frame(height: height)
        .frame(maxWidth: .infinity)
        .background(.ultraThinMaterial, in: .capsule)
        .background(Color(red: 28 / 255, green: 34 / 255, blue: 35 / 255).opacity(0.55), in: .capsule)
        .overlay {
            Capsule().strokeBorder(.white.opacity(focus.wrappedValue ? 0.35 : 0.14), lineWidth: 1)
        }
        .shadow(color: .black.opacity(0.55), radius: 14, y: 8)
    }
}
