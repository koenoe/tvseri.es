import Core
import SwiftUI

// Provisional: no Settings board on the Duo canvas yet (only Your data's
// alert, on Overlays · The overlay system); native list, kit tokens only.
/// Settings, from You's gear: a native list in the sheet's plain glass
/// (TOKENS.md, the `panel` surface). Slice 1 holds what the App Store asks
/// for: who is signed in, Your data (account deletion), Privacy,
/// Acknowledgements and Sign out.
struct SettingsSheet: View {
    /// Provided when hosted inside `ClosedBottomCard` (Closed Duo); `nil` when
    /// presented natively via `.sheet` (Held Tall and Open Wide).
    var onClose: (() -> Void)? = nil

    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @Environment(\.closedCardDrag) private var closedCardDrag

    var body: some View {
        let isCard = onClose != nil
        NavigationStack {
            List {
                if let me = model.me {
                    Section {
                        MemberRow(me: me)
                    }
                }
                Section {
                    NavigationLink(value: SettingsPage.yourData) {
                        Label(.yourData, systemImage: "tray.full")
                    }
                }
                Section(.about) {
                    Link(destination: SettingsPage.privacyURL) {
                        Label(.privacy, systemImage: "hand.raised")
                    }
                    NavigationLink(value: SettingsPage.acknowledgements) {
                        Label(.acknowledgements, systemImage: "doc.text")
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
            .listStyle(.insetGrouped)
            .scrollContentBackground(isCard ? .hidden : .automatic)
            .containerBackground(.clear, for: .navigation)
            .navigationTitle(Text(.settings))
            .toolbarTitleDisplayMode(.inline)
            .navigationDestination(for: SettingsPage.self) { page in
                switch page {
                case .yourData:
                    YourDataView(transparentBackground: isCard)
                case .acknowledgements:
                    AcknowledgementsView(transparentBackground: isCard)
                }
            }
            .toolbar {
                if isCard {
                    ToolbarItem(placement: .principal) {
                        Text(.settings)
                            .kitFont(.body, weight: .semibold)
                            .foregroundStyle(.white)
                            .frame(maxWidth: .infinity)
                            .frame(height: 44)
                            .contentShape(.rect)
                            .gesture(
                                DragGesture(minimumDistance: 8)
                                    .onChanged { closedCardDrag?.onChanged($0.translation.height) }
                                    .onEnded { closedCardDrag?.onEnded($0.translation.height, $0.predictedEndTranslation.height) }
                            )
                    }
                }
                SheetClose {
                    if let onClose { onClose() } else { dismiss() }
                }
            }
            .sheetChrome()
        }
        .presentationDragIndicator(.visible)
    }
}

#if DEBUG
#Preview {
    SettingsSheet()
        .environment(DemoServices.model(.signedIn))
}
#endif
