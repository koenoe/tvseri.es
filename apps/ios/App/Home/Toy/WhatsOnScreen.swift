import Artwork
import Core
import SwiftUI

/// The TV screen (`WhatsOn` + `ChannelCaption`, `whats-on/layout.ts`):
/// channel backdrop shaded into its series' `backdropColor` (and darker top
/// band under `CH 01` + network wordmark); tapping the title treatment opens
/// the series alongside `Open {Show}`, and `All on {network}` opens the
/// network's landing.
struct WhatsOnScreen: View {
    let channel: Home.Toy.WhatsOn.Channel

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        let ink = Color(ink: channel.show.color)
        Picture(channel.show.backdrop, .hero, slot: .card)
            .background(Color(red: 12 / 255, green: 14 / 255, blue: 15 / 255))
            .overlay {
                ZStack {
                    LinearGradient(stops: [
                        .init(color: .black.opacity(0.45), location: 0),
                        .init(color: .black.opacity(0), location: 0.3),
                        .init(color: .black.opacity(0), location: 0.45),
                        .init(color: ink.opacity(0.94), location: 1),
                    ], startPoint: .top, endPoint: .bottom)
                    if pose == .wide {
                        LinearGradient(stops: [
                            .init(color: ink.opacity(0.55), location: 0),
                            .init(color: ink.opacity(0), location: 0.55),
                        ], startPoint: .leading, endPoint: .trailing)
                    }
                }
            }
            .overlay(alignment: .top) { top }
            .overlay(alignment: .bottomLeading) { foot }
            .clipShape(.rect(cornerRadius: 16))
            .overlay(RoundedRectangle(cornerRadius: 16).strokeBorder(.white.opacity(0.1), lineWidth: 1))
            .id(channel.number)
            .transition(.opacity)
            .accessibilityElement(children: .contain)
            .accessibilityLabel(channel.label)
    }

    private var top: some View {
        HStack(alignment: .top) {
            // `CAPTION_CHANNEL`: title2 on a line as tall as its size (`leading-none`).
            Text(verbatim: channel.screen ?? ToyWords.channel(channel.number))
                .kitFont(.title2, lineHeight: kitWide ? 24 : 20)
                .monospacedDigit()
            Spacer(minLength: Spacing.s16)
            Group {
                if channel.network.wordmark.isEmpty {
                    // `CAPTION_NETWORK`: `leading-none`.
                    Text(verbatim: channel.network.name)
                        .kitFont(.bodySm, weight: .semibold, lineHeight: 14)
                } else {
                    LogoMark(network: channel.network.wordmark, name: channel.network.name)
                        .frame(maxWidth: 112, maxHeight: 15, alignment: .trailing)
                        // Dark TMDB wordmarks read white over the TV backdrop (`brightness-0 invert`).
                        .colorMultiply(.black)
                        .colorInvert()
                }
            }
            .padding(.top, 3)
        }
        .foregroundStyle(.white)
        .shadow(color: .black.opacity(0.6), radius: 4, y: 1)
        .padding(.horizontal, kitWide ? Spacing.s32 : Spacing.s20)
        .padding(.top, kitWide ? 28 : Spacing.s16)
    }

    private var foot: some View {
        let route = SeriesRoute(id: channel.show.id, source: "whats-on", color: channel.show.color, hasAired: channel.show.inferredHasAired())
        return VStack(alignment: .leading, spacing: Spacing.s12) {
            NavigationLink(value: route) {
                TitleArt(
                    logo: channel.show.logo,
                    title: channel.show.title,
                    variant: .feature,
                    // The feature variant's logo box (`ChannelCaption`).
                    box: pose == .wide ? CGSize(width: 260, height: 64) : CGSize(width: 200, height: 48)
                )
            }
            .buttonStyle(.plain)
            .seriesZoomSource(route)
            .accessibilityHidden(true)

            ShowFacts(tile: channel.show)
            actions
        }
        .padding(kitWide ? Spacing.s32 : Spacing.s20)
    }

    /// Open, then "All on HBO" to the network's landing where it has one
    /// (the web's `ACTION_PAIR`, 12 apart); stacked when the pair doesn't
    /// fit on one line.
    @ViewBuilder
    private var actions: some View {
        let open = ToyOpenButton(
            id: channel.show.id,
            title: channel.show.title,
            color: channel.show.color,
            source: "whats-on",
            words: channel.open
        )
        if let all = channel.all, let route = all.target.flatMap(DiscoverRoute.init) {
            let allOn = NavigationLink(value: route) {
                CapsuleLabel(verbatim: all.text, glyph: .arrowRight16)
            }
            .buttonStyle(.borderedCapsule())
            ViewThatFits(in: .horizontal) {
                HStack(spacing: Spacing.s12) {
                    open.fixedSize()
                    allOn.fixedSize()
                }
                VStack(alignment: .leading, spacing: Spacing.s8) {
                    open
                    allOn
                }
            }
        } else {
            open
        }
    }
}
