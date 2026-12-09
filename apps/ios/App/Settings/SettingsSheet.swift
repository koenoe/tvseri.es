import Core
import SwiftUI

// Provisional: no Settings board on the Duo canvas yet (only Your data's
// alert, on Overlays · The overlay system); native list, kit tokens only.
/// Settings, from You's gear: a native list in the sheet's plain glass
/// (TOKENS.md, the `panel` surface). Slice 1 holds what the App Store asks
/// for: who is signed in, Your data (account deletion), Privacy,
/// Acknowledgements and Sign out.
struct SettingsSheet: View {
    private enum CardPage: Equatable {
        case yourData
        case acknowledgements
        case licence(Acknowledgement)
    }

    /// Provided when hosted inside `ClosedBottomCard` (Closed Duo); `nil` when
    /// presented natively via `.sheet` (Held Tall and Open Wide).
    var onClose: (() -> Void)? = nil

    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @Environment(\.closedCardDrag) private var closedCardDrag
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var cardPage: CardPage?

    var body: some View {
        if let onClose {
            // Inside `ClosedBottomCard` (main window ZStack): avoid `NavigationStack`
            // and `.sheetChrome()` (`.toolbarVerticalBehavior(.disabled)`), which
            // disable the iPhone Duo right vertical chrome for the entire window.
            VStack(spacing: 0) {
                cardBar(onClose: onClose)
                Rectangle()
                    .fill(.white.opacity(0.08))
                    .frame(height: 0.5)
                cardContent
            }
        } else {
            NavigationStack {
                settingsList(isCard: false)
                    .listStyle(.insetGrouped)
                    .scrollContentBackground(.automatic)
                    .containerBackground(.clear, for: .navigation)
                    .navigationTitle(Text(.settings))
                    .toolbarTitleDisplayMode(.inline)
                    .navigationDestination(for: SettingsPage.self) { page in
                        switch page {
                        case .yourData:
                            YourDataView(transparentBackground: false)
                        case .acknowledgements:
                            AcknowledgementsView(transparentBackground: false)
                        }
                    }
                    .toolbar {
                        SheetClose { dismiss() }
                    }
                    .sheetChrome()
            }
            .presentationDragIndicator(.visible)
            .duoSheetPlacement()
        }
    }

    @ViewBuilder
    private var cardContent: some View {
        switch cardPage {
        case nil:
            settingsList(isCard: true)
                .listStyle(.insetGrouped)
                .scrollContentBackground(.hidden)
        case .yourData:
            YourDataView(transparentBackground: true, inCard: true)
        case .acknowledgements:
            AcknowledgementsView(transparentBackground: true) { item in
                withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) {
                    cardPage = .licence(item)
                }
            }
        case let .licence(item):
            LicenceView(item: item, inCard: true)
        }
    }

    private func cardBar(onClose: @escaping () -> Void) -> some View {
        ZStack {
            cardTitle
                .kitFont(.body, weight: .semibold)
                .foregroundStyle(.white)
                .lineLimit(1)
                .padding(.horizontal, 68)

            HStack {
                if cardPage == nil {
                    CloseCircleButton(action: onClose)
                } else {
                    Button {
                        withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) {
                            if case .licence = cardPage {
                                cardPage = .acknowledgements
                            } else {
                                cardPage = nil
                            }
                        }
                    } label: {
                        Image(systemName: "chevron.left")
                            .font(.system(size: SheetClose.iconPointSize, weight: .semibold))
                            .foregroundStyle(.primary)
                    }
                    .buttonStyle(.glassCircle(SheetClose.diameter))
                    .accessibilityLabel("Back")
                }
                Spacer(minLength: 0)
            }
        }
        .frame(height: 60)
        .padding(.horizontal, Spacing.s16)
        .contentShape(.rect)
        .simultaneousGesture(
            DragGesture(minimumDistance: 8)
                .onChanged { closedCardDrag?.onChanged($0.translation.height) }
                .onEnded { closedCardDrag?.onEnded($0.translation.height, $0.predictedEndTranslation.height) }
        )
    }

    private var cardTitle: Text {
        switch cardPage {
        case nil:
            Text(.settings)
        case .yourData:
            Text(.yourData)
        case .acknowledgements:
            Text(.acknowledgements)
        case let .licence(item):
            Text(verbatim: item.name)
        }
    }

    private func settingsList(isCard: Bool) -> some View {
        List {
            if let me = model.me {
                Section {
                    MemberRow(me: me)
                }
            }
            Section {
                if isCard {
                    Button {
                        withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) {
                            cardPage = .yourData
                        }
                    } label: {
                        cardNavigationLabel(.yourData, systemImage: "tray.full")
                    }
                    .foregroundStyle(.white)
                } else {
                    NavigationLink(value: SettingsPage.yourData) {
                        Label(.yourData, systemImage: "tray.full")
                    }
                }
            }
            Section(.about) {
                Link(destination: SettingsPage.privacyURL) {
                    Label(.privacy, systemImage: "hand.raised")
                }
                if isCard {
                    Button {
                        withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) {
                            cardPage = .acknowledgements
                        }
                    } label: {
                        cardNavigationLabel(.acknowledgements, systemImage: "doc.text")
                    }
                    .foregroundStyle(.white)
                } else {
                    NavigationLink(value: SettingsPage.acknowledgements) {
                        Label(.acknowledgements, systemImage: "doc.text")
                    }
                }
            }
            Section {
                Button(.signOut, systemImage: "rectangle.portrait.and.arrow.right") {
                    Task { await model.signOut() }
                }
            } footer: {
                Text(.version(AppVersion.marketing, AppVersion.build))
            }
        }
    }

    private func cardNavigationLabel(_ title: LocalizedStringResource, systemImage: String) -> some View {
        HStack {
            Label(title, systemImage: systemImage)
            Spacer(minLength: 0)
            Image(systemName: "chevron.right")
                .font(.footnote.weight(.semibold))
                .foregroundStyle(.tertiary)
        }
    }
}

#if DEBUG
#Preview {
    SettingsSheet()
        .environment(DemoServices.model(.signedIn))
}
#endif
