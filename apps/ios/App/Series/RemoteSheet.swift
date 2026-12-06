import AuthenticationServices
import Core
import SwiftUI

/// The Remote as a sheet (closed and held tall; open wide too until the
/// anchored panel is built): the web's white Remote, key for key. Signed out
/// it holds the web's four keys (Watched next episode, Edit watch history,
/// Add to favourites, Add to watchlist), each opening the sign-in sheet, as
/// the web's tile Remote signed out.
struct RemoteSheet: View {
    let series: Series

    @Environment(\.dismiss) private var dismiss
    @Environment(AppModel.self) private var model

    var body: some View {
        NavigationStack {
            ScrollView {
                Group {
                    if model.phase == .signedIn {
                        Text(.remoteMarkingLater)
                            .kitFont(.body)
                            .foregroundStyle(Color(.ground))
                            .frame(maxWidth: .infinity, alignment: .leading)
                    } else {
                        RemoteKeys()
                    }
                }
                .padding(Spacing.s16)
            }
            .scrollBounceBehavior(.basedOnSize)
            .navigationTitle(series.title)
            .toolbarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(role: .close) { dismiss() }
                }
            }
        }
        .accessibilityLabel(Text(.remoteTitle(series.title)))
        // The web's remote surface: white, its chrome drawn in ink.
        .environment(\.colorScheme, .light)
        .tint(Color(.ink))
        .presentationBackground(.white)
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        // Signed in from a key: the member's keys need the marking routes,
        // which the app doesn't have yet, so the sheet steps aside.
        .onChange(of: model.phase) { _, phase in
            if phase == .signedIn { dismiss() }
        }
    }
}

/// The keys: the big key, then a row of three, each asking to sign in.
private struct RemoteKeys: View {
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession

    var body: some View {
        VStack(spacing: Spacing.s8) {
            Button(action: signIn) {
                HStack(spacing: Spacing.s12) {
                    Image(systemName: "eye")
                        .font(.system(size: 20))
                        .foregroundStyle(Color.remoteW40)
                        .frame(width: 112, height: 63)
                        .background(Color.remoteKey, in: .rect(cornerRadius: 6))
                        .overlay(RoundedRectangle(cornerRadius: 6).strokeBorder(Color.remoteLine, lineWidth: 1))
                    Text(.watchedNextEpisode)
                        .kitFont(.bodySm, weight: .medium)
                        .foregroundStyle(Color(.ground))
                    Spacer(minLength: 0)
                }
                .padding(Spacing.s12)
                .frame(minHeight: 104)
            }
            .buttonStyle(RemoteKeyStyle())
            HStack(spacing: Spacing.s8) {
                SmallKey(title: .editWatchHistory, systemImage: "pencil", action: signIn)
                SmallKey(title: .addToFavourites, systemImage: "heart", action: signIn)
                SmallKey(title: .addToWatchlist, systemImage: "bookmark", action: signIn)
            }
        }
        .disabled(model.isSigningIn)
    }

    private func signIn() {
        Task { await model.signIn(with: webAuthenticationSession) }
    }
}

/// A key in the row: its icon over its label.
private struct SmallKey: View {
    let title: LocalizedStringResource
    let systemImage: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(spacing: Spacing.s8) {
                Image(systemName: systemImage)
                    .font(.system(size: 20))
                Text(title)
                    .kitFont(.caption, weight: .medium)
                    .multilineTextAlignment(.center)
            }
            .foregroundStyle(Color.remoteW80)
            .padding(.horizontal, Spacing.s8)
            .padding(.top, 22)
            .padding(.bottom, Spacing.s12)
            .frame(maxWidth: .infinity, minHeight: 104, alignment: .top)
        }
        .buttonStyle(RemoteKeyStyle())
    }
}

/// The web's `.remote-key`: an ink-6% key on white, with a 1 pt ink-7% line
/// and a 2 pt ink-14% edge at its foot; ink 10% pressed.
private struct RemoteKeyStyle: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .background(configuration.isPressed ? Color.remoteKeyPressed : Color.remoteKey, in: .rect(cornerRadius: 8))
            .overlay(alignment: .bottom) {
                UnevenRoundedRectangle(bottomLeadingRadius: 8, bottomTrailingRadius: 8)
                    .fill(Color.remoteEdge)
                    .frame(height: 2)
            }
            .overlay(RoundedRectangle(cornerRadius: 8).strokeBorder(Color.remoteLine, lineWidth: 1))
            .contentShape(.rect(cornerRadius: 8))
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.98 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}

private extension Color {
    /// The web's --rk-* steps: the ground mixed into white.
    static func remoteMix(_ ground: Double) -> Color {
        Color(.ground).mix(with: .white, by: 1 - ground)
    }

    static let remoteKey = remoteMix(0.06)
    static let remoteKeyPressed = remoteMix(0.10)
    static let remoteW80 = remoteMix(0.80)
    static let remoteW40 = remoteMix(0.40)
    static let remoteEdge = Color(.ground).opacity(0.14)
    static let remoteLine = Color(.ground).opacity(0.07)
}
