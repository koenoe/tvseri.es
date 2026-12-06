import AuthenticationServices
import Core
import SwiftUI

/// The one screen for everything that needs an account (Signed out · needs
/// an account): the web's 401 page made native. The Cheers still on top
/// fading into its ground, S04E01 · Sign in needed, the web's headline, one
/// line naming what lives in the account, Sign in, and the still's quote.
/// Open wide the still fills the screen, the words bottom left and clear of
/// the fold, the credit bottom right.
struct SignedOutScreen: View {
    /// "Your {thing} lives in your account…": the only part that changes.
    let line: LocalizedStringResource

    @Environment(\.pose) private var pose
    @State private var visibleHeight: CGFloat = 0
    @State private var foldStart: CGFloat?

    /// The still's calm area, measured on the web (`SIGN_IN_STILL.ground`).
    static let ground = Color(.sRGB, red: 0x16 / 255, green: 0x19 / 255, blue: 0x1D / 255)

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Spacer(minLength: pose == .wide ? Spacing.s48 : stillHeight * 0.62)
                SignedOutWords(line: line, showsCredit: pose != .wide)
                    .frame(maxWidth: wordsWidth, alignment: .leading)
            }
            .padding(.horizontal, Spacing.page)
            .padding(.bottom, Spacing.s32)
            .frame(maxWidth: .infinity, minHeight: visibleHeight, alignment: .bottomLeading)
        }
        .scrollBounceBehavior(.basedOnSize)
        .onScrollGeometryChange(for: CGFloat.self) { geometry in
            geometry.containerSize.height - geometry.contentInsets.top - geometry.contentInsets.bottom
        } action: { _, height in
            visibleHeight = max(0, height)
        }
        .onFoldStart { foldStart = $0 }
        .background(alignment: .top) { still }
        .background(Self.ground)
        .overlay(alignment: .bottomTrailing) {
            if pose == .wide {
                StillCredit()
                    .padding(.trailing, Spacing.page)
                    .padding(.bottom, Spacing.s32)
            }
        }
    }

    private var still: some View {
        Image(.stillCheers)
            .resizable()
            .scaledToFill()
            .frame(height: pose == .wide ? nil : stillHeight)
            .frame(maxWidth: .infinity, maxHeight: pose == .wide ? .infinity : nil)
            .clipped()
            .overlay {
                // The web's still scrims (error/scrims.ts) in the still's
                // ground: the top's, then from the foot (phone) or the left
                // and the foot (desktop, open wide).
                LinearGradient(stops: [.init(color: .black.opacity(0.5), location: 0), .init(color: .black.opacity(0), location: 0.2)], startPoint: .top, endPoint: .bottom)
                if pose == .wide {
                    LinearGradient(stops: [.init(color: Self.ground.opacity(0.95), location: 0), .init(color: Self.ground.opacity(0.86), location: 0.32), .init(color: Self.ground.opacity(0), location: 0.64)], startPoint: .leading, endPoint: .trailing)
                    LinearGradient(stops: [.init(color: Self.ground.opacity(0.92), location: 0), .init(color: Self.ground.opacity(0), location: 0.44)], startPoint: .bottom, endPoint: .top)
                } else {
                    LinearGradient(stops: [.init(color: Self.ground, location: 0), .init(color: Self.ground.opacity(0.9), location: 0.36), .init(color: Self.ground.opacity(0), location: 0.74)], startPoint: .bottom, endPoint: .top)
                }
            }
            .ignoresSafeArea()
            .accessibilityHidden(true)
    }

    /// The web's phone frame, the top 520 pt.
    private var stillHeight: CGFloat { 520 }

    private var wordsWidth: CGFloat {
        let width = foldStart.map { max(0, $0 - Spacing.page) } ?? .infinity
        return min(width, Spacing.readingWidth)
    }
}

/// The words: code and kicker, headline, line, Sign in, the still's quote.
private struct SignedOutWords: View {
    let line: LocalizedStringResource
    let showsCredit: Bool

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                HStack(spacing: Spacing.s8) {
                    Text(verbatim: "S04E01")
                        .kitFont(.caption, weight: .medium)
                        .monospacedDigit()
                        .foregroundStyle(.white)
                        .padding(.horizontal, Spacing.s8)
                        .frame(minWidth: 54, minHeight: 22)
                        .background(.white.opacity(0.16), in: .rect(cornerRadius: 6))
                    Text(.signedOutKicker)
                        .kitFont(.overline)
                        .textCase(.uppercase)
                        .foregroundStyle(.white.opacity(0.8))
                }
                Text(.signedOutTitle)
                    .kitFont(.title1)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)
                Text(line)
                    .kitFont(.body)
                    .foregroundStyle(.white.opacity(0.8))
            }
            Button {
                Task { await model.signIn(with: webAuthenticationSession) }
            } label: {
                if model.isSigningIn {
                    ProgressView().tint(Color(.ink))
                } else {
                    Text(.signIn)
                }
            }
            .buttonStyle(.primaryCapsule)
            .disabled(model.isSigningIn)
            .accessibilityLabel(Text(.signIn))
            if showsCredit {
                StillCredit()
            }
        }
    }
}

/// "Where everybody knows your name." and whose line it is.
private struct StillCredit: View {
    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s4) {
            Text(.stillCheersQuote)
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.8))
            Text(.stillCheersCredit)
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
        }
        .accessibilityElement(children: .combine)
    }
}
