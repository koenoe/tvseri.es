import Core
import SwiftUI

/// Web `ShelfHeader` + `ShelfToolbar` (`toolbarStyles.ts`): shelf title, rule,
/// count, `Watching` `Status` pill, sort menu, responsive find input, visitor
/// filter chips (`New to you` / `You both`), and owner `Select` toggle.
struct ProfileLibraryToolbar: View {
    let library: ProfileLibrary
    let activeFilter: ProfileLibrary.WatchingFilter?
    @Binding var query: String
    @Binding var isFindOpen: Bool
    @Binding var isSelecting: Bool
    /// The page's own text field: the shell keeps it clear of the keyboard.
    var findFocus: FocusState<Bool>.Binding
    var onOpenStatus: () -> Void
    var onSelectSort: (String) -> Void
    var onToggleWithFilter: (ProfileLibrary.WithFilter) -> Void
    var onSubmitQuery: (String) -> Void

    @Environment(\.kitWide) private var kitWide

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            shelfHeader

            if kitWide, !library.description.isEmpty {
                Text(library.description)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .padding(.top, Spacing.s8)
            }

            controlsRow
                .padding(.top, kitWide ? Spacing.s24 : Spacing.s16)

            if !kitWide, let visitor = library.visitorFilters,
               visitor.newCount > 0 || visitor.sharedCount > 0 {
                FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                    visitorChips(visitor)
                }
                .padding(.top, Spacing.s12)
            }

            if !kitWide, isFindOpen {
                findField
                    .padding(.top, Spacing.s12)
            }
        }
    }

    private var shelfHeader: some View {
        let hasStatusOptions = library.shelf == .watching
            && ((library.watchingFilters?.waiting ?? 0) > 0 || (library.watchingFilters?.snoozed ?? 0) > 0 || activeFilter != nil)
        let statusActive = activeFilter != nil

        return ProfileSectionHead(
            title: library.title,
            trailing: {
                HStack(spacing: Spacing.s12) {
                    if library.total > 0 {
                        Text(library.total.formatted())
                            .kitFont(.bodySm)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))
                            .fixedSize(horizontal: true, vertical: false)
                    }

                    if hasStatusOptions {
                        if statusActive {
                            Button(action: onOpenStatus) {
                                statusButtonLabel
                            }
                            .buttonStyle(.primaryCapsule(.xs, leadingIcon: false, fullWidth: false))
                        } else {
                            Button(action: onOpenStatus) {
                                statusButtonLabel
                            }
                            .buttonStyle(.borderedCapsule(.xs, leadingIcon: false))
                        }
                    }
                }
            }
        )
    }

    private var statusButtonLabel: some View {
        HStack(spacing: 5) {
            Text(statusLabel)
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
            GlyphIcon(glyph: .chevronDown15, size: 12)
                .accessibilityHidden(true)
        }
    }

    private var statusLabel: String {
        switch activeFilter {
        case .waitingToBinge: "Waiting to binge"
        case .snoozed: "Snoozed"
        case nil, .unknown: "Status"
        }
    }

    private var controlsRow: some View {
        HStack(spacing: 10) {
            if !library.sorts.isEmpty {
                sortMenu
            }

            if kitWide {
                findField
                    .frame(width: 240)

                if let visitor = library.visitorFilters {
                    visitorChips(visitor)
                }
            }

            Spacer(minLength: 0)

            if !kitWide {
                Button {
                    withAnimation(.snappy(duration: 0.2)) {
                        isFindOpen.toggle()
                    }
                } label: {
                    GlyphIcon(glyph: isFindOpen ? .close16 : .search22, size: 16)
                        .foregroundStyle(.white)
                        .frame(width: 36, height: 36)
                        .background(.white.opacity(0.06), in: .rect(cornerRadius: 10))
                        .overlay {
                            RoundedRectangle(cornerRadius: 10)
                                .strokeBorder(.white.opacity(0.08), lineWidth: 1)
                        }
                        .frame(minWidth: 44, minHeight: 44)
                        .contentShape(.rect)
                        .padding(-Spacing.s4)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(isFindOpen ? "Close search" : "Find in \(library.title)")
            }

            if library.isOwner, library.bulkAction != nil, !library.items.isEmpty || isSelecting {
                Button {
                    withAnimation(.snappy(duration: 0.22)) {
                        isSelecting.toggle()
                    }
                } label: {
                    HStack(spacing: Spacing.s8) {
                        if kitWide {
                            GlyphIcon(glyph: .check16, size: 15)
                                .accessibilityHidden(true)
                        }
                        Text(isSelecting ? "Done" : "Select")
                            .kitFont(.meta, weight: .medium)
                            .lineLimit(1)
                            .fixedSize(horizontal: true, vertical: false)
                    }
                    .foregroundStyle(isSelecting ? Color.ink : .white)
                    .padding(.horizontal, 14)
                    .frame(height: 36)
                    .background(isSelecting ? Color.white : .white.opacity(0.06), in: .rect(cornerRadius: 10))
                    .overlay {
                        if !isSelecting {
                            RoundedRectangle(cornerRadius: 10)
                                .strokeBorder(.white.opacity(0.08), lineWidth: 1)
                        }
                    }
                    .frame(minHeight: 44)
                    .contentShape(.rect)
                    .padding(.vertical, -Spacing.s4)
                }
                .buttonStyle(.plain)
            }
        }
    }

    private var sortMenu: some View {
        let activeLabel = library.sorts.first { $0.id == library.sort }?.label ?? "Sort"
        return Menu {
            ForEach(library.sorts) { option in
                Button {
                    onSelectSort(option.id)
                } label: {
                    if option.id == library.sort {
                        Label(option.label, systemImage: "checkmark")
                    } else {
                        Text(option.label)
                    }
                }
            }
        } label: {
            HStack(spacing: Spacing.s8) {
                GlyphIcon(glyph: .sort16, size: 15)
                    .accessibilityHidden(true)
                Text(activeLabel)
                    .kitFont(.meta, weight: .medium)
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
                GlyphIcon(glyph: .chevronDown16, size: 14)
                    .accessibilityHidden(true)
            }
            .foregroundStyle(.white)
            .padding(.horizontal, Spacing.s12)
            .frame(height: 36)
            .background(.white.opacity(0.06), in: .rect(cornerRadius: 10))
            .overlay {
                RoundedRectangle(cornerRadius: 10)
                    .strokeBorder(.white.opacity(0.08), lineWidth: 1)
            }
            .frame(minHeight: 44)
            .contentShape(.rect)
            .padding(.vertical, -Spacing.s4)
        }
        .buttonStyle(.plain)
    }

    private var findField: some View {
        HStack(spacing: Spacing.s8) {
            GlyphIcon(glyph: .search22, size: 15)
                .foregroundStyle(.white.opacity(0.5))
                .accessibilityHidden(true)

            TextField("Find in \(library.title)", text: $query)
                .kitFont(.meta)
                .foregroundStyle(.white)
                .submitLabel(.search)
                .focused(findFocus)
                .autocorrectionDisabled()
                .textInputAutocapitalization(.never)

            if !query.isEmpty {
                Button {
                    query = ""
                    onSubmitQuery("")
                } label: {
                    GlyphIcon(glyph: .close16, size: 13)
                        .foregroundStyle(.white.opacity(0.6))
                        .frame(minWidth: 32, minHeight: 32)
                        .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Clear search")
            }
        }
        .padding(.horizontal, Spacing.s12)
        .frame(height: 36)
        .background(.white.opacity(0.04), in: .rect(cornerRadius: 10))
        .overlay {
            RoundedRectangle(cornerRadius: 10)
                .strokeBorder(.white.opacity(0.1), lineWidth: 1)
        }
        .id(ProfilePageField.id)
    }

    @ViewBuilder
    private func visitorChips(_ filters: ProfileLibrary.VisitorFilters) -> some View {
        if filters.newCount > 0 {
            let active = library.withFilter == .new
            let greenFill = Color(.sRGB, red: 143 / 255, green: 220 / 255, blue: 90 / 255)
            let offText = Color(.sRGB, red: 185 / 255, green: 236 / 255, blue: 149 / 255)
            let onText = Color(.sRGB, red: 21 / 255, green: 32 / 255, blue: 16 / 255)

            Button {
                onToggleWithFilter(.new)
            } label: {
                HStack(spacing: Spacing.s6) {
                    GlyphIcon(glyph: .sparkle13, size: 13)
                        .accessibilityHidden(true)
                    Text("New to you")
                        .kitFont(.meta, weight: .medium)
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                }
                .foregroundStyle(active ? onText : offText)
                .padding(.leading, 10)
                .padding(.trailing, Spacing.s12)
                .frame(height: 32)
                .background(active ? offText : greenFill.opacity(0.14), in: .capsule)
                .overlay {
                    if !active {
                        Capsule().strokeBorder(greenFill.opacity(0.22), lineWidth: 1)
                    }
                }
                .frame(minHeight: 44)
                .contentShape(.capsule)
                .padding(.vertical, -Spacing.s6)
            }
            .buttonStyle(.plain)
        }

        if filters.sharedCount > 0 {
            let active = library.withFilter == .shared
            Button {
                onToggleWithFilter(.shared)
            } label: {
                HStack(spacing: Spacing.s6) {
                    GlyphIcon(glyph: .users13, size: 13)
                        .accessibilityHidden(true)
                    Text("You both")
                        .kitFont(.meta, weight: .medium)
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                }
                .foregroundStyle(active ? Color.ink : .white.opacity(0.8))
                .padding(.leading, 10)
                .padding(.trailing, Spacing.s12)
                .frame(height: 32)
                .background(active ? Color.white : .white.opacity(0.06), in: .capsule)
                .frame(minHeight: 44)
                .contentShape(.capsule)
                .padding(.vertical, -Spacing.s6)
            }
            .buttonStyle(.plain)
        }
    }
}
