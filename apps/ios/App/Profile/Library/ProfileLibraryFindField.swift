import SwiftUI

/// The web's `FindField` on a shelf: "Find in <shelf>", clearing with its ×.
/// Settings' finds say what they search (`prompt`, "Filter services").
/// The welcome's finds opt into its capsule (`style: .welcome`).
struct ProfileLibraryFindField: View {
    enum Style: Equatable {
        /// Library Filter, Settings' Popular services and CountryPicker: the
        /// 36 pt rounded field.
        case standard
        /// The welcome's capsule, `height` tall: a 16 pt glyph, `bodySm`
        /// type, a rim that brightens while typing and a filled clear.
        /// `floating` lays it on glass for the bar over the grids (thin
        /// material under a tinted capsule, and a shadow).
        case welcome(height: CGFloat = 44, floating: Bool = false)
    }

    let title: String
    var prompt: String?
    @Binding var query: String
    var findFocus: FocusState<Bool>.Binding
    var style: Style = .standard
    var onSubmitQuery: (String) -> Void

    var body: some View {
        switch style {
        case .standard:
            standardField
        case let .welcome(height, floating):
            welcomeField(height: height, floating: floating)
        }
    }

    private var placeholder: String {
        prompt ?? "Find in \(title)"
    }

    // MARK: Standard

    private var standardField: some View {
        HStack(spacing: Spacing.s8) {
            GlyphIcon(glyph: .search22, size: 15)
                .foregroundStyle(.white.opacity(0.5))
                .accessibilityHidden(true)

            TextField(placeholder, text: $query)
                .kitFont(.meta)
                .foregroundStyle(.white)
                .submitLabel(.search)
                .focused(findFocus)
                .autocorrectionDisabled()
                .textInputAutocapitalization(.never)

            if !query.isEmpty {
                clearButton(side: 32) {
                    GlyphIcon(glyph: .close16, size: 13)
                        .foregroundStyle(.white.opacity(0.6))
                        .frame(minWidth: 32, minHeight: 32)
                }
            }
        }
        .padding(.horizontal, Spacing.s12)
        .frame(height: 36)
        .background(.white.opacity(0.04), in: .rect(cornerRadius: 10))
        .overlay {
            RoundedRectangle(cornerRadius: 10)
                .strokeBorder(.white.opacity(0.1), lineWidth: 1)
        }
        .recordsSnapshotFrame("find-field")
    }

    // MARK: Welcome

    private func welcomeField(height: CGFloat, floating: Bool) -> some View {
        // The clear's circle sits concentric with the capsule's end.
        let clearSide = height - 2 * Spacing.s4
        return HStack(spacing: Spacing.s8) {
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
                clearButton(side: clearSide) {
                    Image(systemName: "xmark.circle.fill")
                        .font(.system(size: 17))
                        .foregroundStyle(.white.opacity(0.6))
                        .frame(width: clearSide, height: clearSide)
                }
            }
        }
        .padding(.leading, Spacing.s16)
        .padding(.trailing, query.isEmpty ? Spacing.s16 : Spacing.s4)
        .frame(height: height)
        .background {
            if floating {
                Capsule()
                    .fill(Color(red: 28 / 255, green: 34 / 255, blue: 35 / 255).opacity(0.55))
                    .background(.ultraThinMaterial, in: .capsule)
                    .shadow(color: .black.opacity(0.55), radius: 14, y: 8)
            } else {
                Capsule().fill(.white.opacity(0.06))
            }
        }
        .overlay {
            Capsule()
                .strokeBorder(.white.opacity(findFocus.wrappedValue ? 0.35 : 0.14), lineWidth: 1)
        }
        .recordsSnapshotFrame("find-field")
    }

    // MARK: Clear

    /// The clear keeps its drawn `side` in the row and takes a 44 pt target
    /// around it (DESIGN.md: anything under 44 gets one): the target reaches
    /// past the drawn frame, and the negative padding gives the row back its
    /// size, so no pixel moves.
    private func clearButton(side: CGFloat, @ViewBuilder label: () -> some View) -> some View {
        let label = label()
        let reach = max(0, (Self.minTarget - side) / 2)
        return Button {
            query = ""
            onSubmitQuery("")
        } label: {
            label
                .frame(minWidth: Self.minTarget, minHeight: Self.minTarget)
                .contentShape(.rect)
                .recordsSnapshotFrame("find-clear-target")
                .padding(-reach)
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Clear search")
    }

    private static let minTarget: CGFloat = 44
}
