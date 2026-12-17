import SwiftUI

/// The pass (spec §1.1): one component for every service and Plex, in
/// Settings, the welcome and Home's edge. Its head, then its zone (what
/// the state holds), on the brand's ground with its depth. As tall as its
/// content, no floor; a pass behind in the wallet takes the front one's
/// height (`height`) and draws only its head.
struct Pass<Zone: View>: View {
    let face: PassFace
    var depth: PassDepth.Kind = .front
    var chevron: PassHead.Chevron = .none
    /// Being issued: the logo breathes, a slow light loops across
    var issuing = false
    /// Behind in the wallet: the front pass's height, its head alone
    var height: CGFloat?
    /// Plays the light across the face once as it appears (just issued)
    var lightsOnAppear = false
    var onHead: (() -> Void)?
    /// The right slot's button (Connect again), a sibling of the head's
    var onSlot: (() -> Void)?
    @ViewBuilder let zone: () -> Zone

    @State private var light = 0

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.passBody)
        #endif
        VStack(spacing: 0) {
            head
            if height == nil {
                zone()
                    .padding(.top, Spacing.s8)
                    .padding(.horizontal, Spacing.s16)
                    .padding(.bottom, Spacing.s16)
                    .transition(.passZone)
            }
        }
        .frame(maxWidth: .infinity)
        .overlay(alignment: .topTrailing) { slotButton }
        .frame(height: height, alignment: .top)
        .background { PassGround(look: face.look, rim: depth.rim) }
        .overlay { if issuing { PassIssuingSweep() } }
        .overlay { PassLight(trigger: light) }
        .background {
            PassDepth(kind: depth, brand: face.look.brand)
                .id(depth)
                .transition(.opacity.animation(PassMotion.easeOut(0.24)))
        }
        .onAppear { if lightsOnAppear { light += 1 } }
        // A group, its head the first thing heard (the name leads it)
        .accessibilityElement(children: .contain)
    }

    /// Connect again: a white 36 capsule in the head's first row, at its
    /// end, before the chevron's room
    @ViewBuilder
    private var slotButton: some View {
        if case let .connect(label) = face.slot, let onSlot {
            Button(action: onSlot) { Text(verbatim: label) }
                .buttonStyle(PrimaryCapsule(size: .compact))
                .fixedSize()
                .padding(.top, Spacing.s16 + 4)
                .padding(.trailing, Spacing.s16 + (chevronShown ? 14 + Spacing.s12 : 0))
        }
    }

    private var chevronShown: Bool {
        if case .none = chevron { return false }
        return true
    }

    @ViewBuilder
    private var head: some View {
        let drawn = PassHead(face: face, chevron: chevron, breathing: issuing)
        if let onHead {
            Button(action: onHead) { drawn.contentShape(.rect) }
                .buttonStyle(.plain)
                .accessibilityElement(children: .combine)
        } else {
            drawn.accessibilityElement(children: .combine)
        }
    }
}

extension PassDepth.Kind {
    /// The top edge's light under each depth
    var rim: Double {
        switch self {
        case .front: 0.14
        case .behind: 0.12
        case .lifted: 0.18
        }
    }
}

extension AnyTransition {
    /// A zone's state change: the old fades out in 120 ms, the new rises 8
    /// and fades in over 240 ms ease-out, overlapping
    static var passZone: AnyTransition {
        .asymmetric(
            insertion: .opacity.combined(with: .offset(y: 8)).animation(PassMotion.easeOut(0.24)),
            removal: .opacity.animation(.easeOut(duration: 0.12))
        )
    }
}

/// A pass being issued rises from below (the sign-in sheet it leaves
/// behind) into its place and grows from .96 (`hero`); under Reduce
/// Motion it fades in. The caller inserts it with `PassMotion.issue`.
struct PassIssue: ViewModifier {
    let from: CGFloat
    let issued: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        if reduceMotion {
            content.opacity(issued ? 1 : 0)
        } else {
            content
                .scaleEffect(issued ? 1 : 0.96)
                .offset(y: issued ? 0 : from)
        }
    }
}

extension AnyTransition {
    static func passIssue(from: CGFloat) -> AnyTransition {
        .asymmetric(
            insertion: .modifier(active: PassIssue(from: from, issued: false), identity: PassIssue(from: from, issued: true)),
            removal: .opacity.animation(PassMotion.easeOut(0.14))
        )
    }
}

extension PassMotion {
    /// The insertion's animation: `hero`, or Reduce Motion's crossfade
    static func issue(reduceMotion: Bool) -> Animation {
        reduceMotion ? reducedIn : hero
    }
}
