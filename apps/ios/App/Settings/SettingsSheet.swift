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

    var body: some View {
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
            .navigationTitle(Text(.settings))
            .toolbarTitleDisplayMode(.inline)
            .navigationDestination(for: SettingsPage.self) { page in
                switch page {
                case .yourData: YourDataView()
                case .acknowledgements: AcknowledgementsView()
                }
            }
            .toolbar {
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
