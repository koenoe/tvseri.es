import SwiftUI

/// The pass: one component for every service and Plex, in Settings' stack,
/// opened over it and in the welcome, the same at rest, moving and opened.
/// Its head, then its zone (what the state holds), on the brand's ground
/// with its depth. As tall as its content, no floor. A press anywhere but
/// its buttons is the pass's (`onPress`): it opens, and opened it goes back.
struct Pass<Zone: View>: View {
    enum Place {
        case stack
        /// On its own page: its head is the page's heading
        case opened
    }

    let face: PassFace
    var place = Place.stack
    /// Under the next pass in the stack, its head alone in sight
    var isCovered = false
    /// Being issued: the logo breathes, a slow light loops across
    var issuing = false
    /// Plays the light across the face once as it appears (just issued)
    var lightsOnAppear = false
    var onPress: (() -> Void)?
    /// The right slot's button, a sibling of the head's
    var onSlot: (() -> Void)?
    @ViewBuilder let zone: () -> Zone

    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.redactionReasons) private var redaction
    @State private var light = 0

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.passBody)
        #endif
        VStack(spacing: 0) {
            head
            zone()
                .environment(\.passPlace, PassPlace(id: face.id, isOpened: place == .opened))
                .padding(.top, Spacing.s8)
                .padding(.horizontal, Spacing.s16)
                .padding(.bottom, Spacing.s16)
                .transition(.passZone)
                // Out of sight under the next pass
                // Never hidden(false): the tile's own hidden words would be
                // read beside its one line (18 Dec)
                .accessibilityHidden(true, isEnabled: isCovered)
        }
        .frame(maxWidth: .infinity)
        // A loading pass: its ground stands, what's on it pulses
        .ghostPulse(redaction.isGhost)
        .overlay(alignment: .topTrailing) { slotButton }
        .background {
            PassGround(look: face.look)
                .overlay(alignment: .top) { if place == .stack { PassGroundGrows(id: face.id, look: face.look) } }
        }
        .overlay { if issuing { PassIssuingSweep() } }
        .overlay { PassLight(trigger: light) }
        .background { PassDepth(id: face.id, covered: isCovered, grows: place == .stack) }
        .contentShape(PassGround.shape)
        .onTapGesture { onPress?() }
        .onAppear { if lightsOnAppear { light += 1 } }
        // A group, its head the first thing heard (the name leads it); one
        // under the next is only as tall as its head
        .contentShape(.accessibility, PassInSight(height: isCovered ? PassHead.height(at: typeSize) : nil))
        .accessibilityElement(children: .contain)
    }

    /// Connect again in white, Review quiet, at the head's end: gone once
    /// the pass opens, its block right below
    @ViewBuilder
    private var slotButton: some View {
        if place == .stack, let onSlot, face.slot != .none {
            PassSlotButton(slot: face.slot, action: onSlot)
                .modifier(PassLeaves(id: face.id, by: 0.33))
                .padding(.top, (PassHead.height - PassSlotButton.height) / 2)
                .padding(.trailing, Spacing.s16)
        }
    }

    @ViewBuilder
    private var head: some View {
        let drawn = PassHead(face: face, showsSlot: place == .stack && onSlot != nil, breathing: issuing)
        if place == .stack, let onPress {
            Button(action: onPress) { drawn.contentShape(.rect) }
                .buttonStyle(.plain)
                .accessibilityElement(children: .combine)
        } else {
            drawn
                .accessibilityElement(children: .combine)
                .accessibilityAddTraits(place == .opened ? .isHeader : [])
        }
    }
}

/// The part of a pass in sight, from its top
private struct PassInSight: Shape {
    let height: CGFloat?

    nonisolated func path(in rect: CGRect) -> Path {
        Path(CGRect(x: rect.minX, y: rect.minY, width: rect.width, height: height ?? rect.height))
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
