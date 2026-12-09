import Artwork
import Core
import SwiftUI

/// The Option A rotating Sign-In screen shown on the `You` tab when signed out
/// (`S04E01 · SIGN IN NEEDED`). Keeps one view tree across all three Duo poses
/// (Closed, Held Tall, Open Wide) matching `tvseries-ios-signed-out-signin-explorations.html`.
struct SignedOutScreen: View {
    let signIn: AppScenes.SignIn
    let scene: AppScenes.SignInScene
    var onKeepBrowsing: () -> Void = {}

    @Environment(\.pose) private var pose
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.searchKeyboardLocked) private var searchKeyboardLocked
    @State private var visibleHeight: CGFloat = 0
    @State private var insets = EdgeInsets()

    var body: some View {
        let ground = Color(ink: scene.ground)

        ZStack(alignment: .topLeading) {
            ground.ignoresSafeArea()

            still(ground: ground)
                .ignoresSafeArea()
                .accessibilityHidden(true)

            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    Spacer(minLength: Spacing.s64)
                    SignedOutWords(
                        signIn: signIn,
                        scene: scene,
                        showsCredit: pose != .wide,
                        onKeepBrowsing: onKeepBrowsing
                    )
                    .frame(maxWidth: wordsWidth, alignment: .leading)
                }
                .padding(.horizontal, horizontalPadding)
                .padding(.bottom, bottomPadding)
                .frame(maxWidth: .infinity, minHeight: visibleHeight, alignment: .bottomLeading)
            }
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
            .ignoresSafeArea(.keyboard)
            .onScrollGeometryChange(for: CGFloat.self) { geometry in
                geometry.containerSize.height - geometry.contentInsets.top - geometry.contentInsets.bottom
            } action: { _, height in
                guard !searchKeyboardLocked else { return }
                visibleHeight = max(0, height)
            }

            wordmarkOverlay
        }
        .ignoresSafeArea(.keyboard)
        .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { nextInsets in
            guard !searchKeyboardLocked else { return }
            insets = nextInsets
        }
        .overlay(alignment: .bottomTrailing) {
            // Open wide the credit sits bottom-trailing while staying mounted across poses.
            StillCredit(quote: scene.quote, credit: scene.credit, alignment: .trailing)
                .frame(maxWidth: 340, alignment: .trailing)
                .padding(.trailing, Spacing.page)
                .padding(.bottom, 42)
                .opacity(pose == .wide ? 1 : 0)
                .accessibilityHidden(pose != .wide)
        }
    }

    private var wordmarkOverlay: some View {
        let logoHeight: CGFloat = pose == .wide ? 24 : 20
        let topInset: CGFloat = if pose == .tall, insets.top >= 88 {
            insets.top - 22 - logoHeight / 2
        } else {
            max(Spacing.s20, insets.top + Spacing.s16)
        }
        let leadingPad: CGFloat = pose == .wide ? 40 : Spacing.page

        return Image("BrandWordmark")
            .resizable()
            .aspectRatio(contentMode: .fit)
            .frame(height: logoHeight)
            .foregroundStyle(.white)
            .shadow(color: .black.opacity(0.35), radius: 8, y: 1)
            .padding(.leading, leadingPad)
            .padding(.top, topInset)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }

    private func still(ground: Color) -> some View {
        let focal = CSSObjectPosition.parse(pose == .wide ? scene.position : scene.phonePosition)
        return FocalStillImage(
            backdrop: scene.backdrop,
            isSeverance: scene.id == "severance",
            focalPoint: UnitPoint(x: focal.x, y: focal.y)
        )
        .frame(height: pose == .wide ? nil : stillHeight)
        .frame(maxWidth: .infinity, maxHeight: pose == .wide ? .infinity : nil)
        .clipped()
        .overlay {
            LinearGradient(
                stops: [
                    .init(color: .black.opacity(0.5), location: 0),
                    .init(color: .black.opacity(0), location: 0.2),
                ],
                startPoint: .top,
                endPoint: .bottom
            )
            LinearGradient(
                stops: [
                    .init(color: ground.opacity(0.95), location: 0),
                    .init(color: ground.opacity(0.86), location: 0.32),
                    .init(color: ground.opacity(0), location: 0.64),
                ],
                startPoint: .leading,
                endPoint: .trailing
            )
            .opacity(pose == .wide ? 1 : 0)
            LinearGradient(stops: footScrim(ground: ground), startPoint: .bottom, endPoint: .top)
        }
    }

    private func footScrim(ground: Color) -> [Gradient.Stop] {
        pose == .wide
            ? [.init(color: ground.opacity(0.92), location: 0), .init(color: ground.opacity(0), location: 0.44)]
            : [.init(color: ground, location: 0), .init(color: ground.opacity(0.9), location: 0.36), .init(color: ground.opacity(0), location: 0.74)]
    }

    private var stillHeight: CGFloat {
        switch pose {
        case .closed: 520
        case .tall: 670
        case .wide: 670
        }
    }

    private var horizontalPadding: CGFloat {
        switch pose {
        case .closed: Spacing.page
        case .tall: 36
        case .wide: 40
        }
    }

    private var bottomPadding: CGFloat {
        switch pose {
        case .closed: 30
        case .tall: Spacing.s32
        case .wide: 42
        }
    }

    private var wordsWidth: CGFloat {
        switch pose {
        case .closed: .infinity
        case .tall: 560
        case .wide: min(leadingPane ?? 470, 470)
        }
    }
}

/// Renders either the bundled Severance asset or a remote TMDB `w1280` still
/// cropped to a CSS `object-position` focal point without distortion.
private struct FocalStillImage: View {
    let backdrop: String?
    let isSeverance: Bool
    let focalPoint: UnitPoint

    @State private var pixelSize: CGSize?
    @State private var remoteFailed = false

    private static let defaultAspectRatio: CGSize = CGSize(width: 16, height: 9)

    var body: some View {
        GeometryReader { proxy in
            let container = proxy.size
            let natural = pixelSize ?? Self.defaultAspectRatio
            let scale = max(
                container.width / max(1, natural.width),
                container.height / max(1, natural.height)
            )
            let drawn = CGSize(width: natural.width * scale, height: natural.height * scale)
            let offsetX = (container.width - drawn.width) * focalPoint.x
            let offsetY = (container.height - drawn.height) * focalPoint.y

            Group {
                if let backdrop, !backdrop.isEmpty, !remoteFailed, let url = URL(string: backdrop) {
                    RemoteImage(
                        url,
                        slot: .hero,
                        contentMode: .fill,
                        alignment: .center,
                        onLoad: { loaded in
                            if loaded.width > 0, loaded.height > 0 {
                                pixelSize = loaded
                            }
                        },
                        onFailure: {
                            remoteFailed = true
                        },
                        loading: {
                            if isSeverance {
                                Image(.stillSeverance).resizable().scaledToFill()
                            } else {
                                Color.clear
                            }
                        }
                    )
                    .id(url)
                } else if isSeverance || remoteFailed {
                    Image(.stillSeverance)
                        .resizable()
                        .scaledToFill()
                } else {
                    Color.clear
                }
            }
            .frame(width: drawn.width, height: drawn.height)
            .offset(x: offsetX, y: offsetY)
            .frame(width: container.width, height: container.height, alignment: .topLeading)
            .clipped()
        }
        .onChange(of: backdrop) { _, _ in
            pixelSize = nil
            remoteFailed = false
        }
    }
}
