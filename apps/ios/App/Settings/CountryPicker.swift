import Core
import SwiftUI

/// The country list in the region card: a search over every country by
/// name or code, rows of flag, name and code, the region checked.
struct CountryPicker: View {
    let countries: [SettingsServices.Country]
    let selected: String
    let onPick: (String) -> Void

    @State private var query = ""
    @FocusState private var findFocus: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            ProfileLibraryFindField(
                title: "",
                prompt: String(localized: .regionSearch(countries.count)),
                query: $query,
                findFocus: $findFocus,
                onSubmitQuery: { _ in }
            )
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 0) {
                    ForEach(matches) { country in
                        row(country)
                    }
                    if matches.isEmpty {
                        Text(.regionNoMatch)
                            .kitFont(.meta)
                            .foregroundStyle(.white.opacity(0.6))
                            .padding(.horizontal, 10)
                            .padding(.vertical, Spacing.s8)
                    }
                }
            }
            .scrollIndicators(.hidden)
            .frame(maxHeight: 248)
            .fixedSize(horizontal: false, vertical: true)
            .padding(.horizontal, -Spacing.s4)
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(.regionChoose))
    }

    private var matches: [SettingsServices.Country] {
        let needle = query.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !needle.isEmpty else { return countries }
        return countries.filter { $0.name.lowercased().contains(needle) || $0.code.lowercased() == needle }
    }

    private func row(_ country: SettingsServices.Country) -> some View {
        let isSelected = country.code == selected
        return Button { onPick(country.code) } label: {
            HStack(spacing: 10) {
                Text(verbatim: CountryFlag.emoji(country.code))
                    .font(.system(size: 20))
                    .accessibilityHidden(true)
                // `CountryCombobox`'s row: `text-body`, the code caption white/60.
                Text(verbatim: country.name)
                    .kitFont(.body)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .frame(maxWidth: .infinity, alignment: .leading)
                Text(verbatim: country.code)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .accessibilityHidden(true)
                if isSelected {
                    GlyphIcon(glyph: .check13)
                        .foregroundStyle(.white)
                        .accessibilityHidden(true)
                }
            }
            .padding(.horizontal, 10)
            .frame(minHeight: 44)
            .background(.white.opacity(isSelected ? 0.08 : 0), in: .rect(cornerRadius: 10))
            .contentShape(.rect(cornerRadius: 10))
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}
