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
