import Artwork
import Core
import SwiftUI

/// The TV (the board's 440 × 300 r16 `k-backdrop`): the channel's backdrop
/// under the board's shade (black/45 down to clear at 30%, clear at 45%, the
/// screen's dark at 92% at the foot); "CH 01" in title3 and the network's
/// wordmark (or its name in bodySm 500) 20 in and 16 down; at the foot, 20
/// in, the series' title art, its facts and Open, 12 apart. The web's "All
/// on {network}" needs a network page the app doesn't have yet.
struct WhatsOnScreen: View {
    let channel: Home.Toy.WhatsOn.Channel

    @Environment(\.pose) private var pose

    var body: some View {
        Picture(channel.show.backdrop, .hero, slot: .card)
            .background(Color(red: 12 / 255, green: 14 / 255, blue: 15 / 255))
            .overlay {
                LinearGradient(stops: [
                    .init(color: .black.opacity(0.45), location: 0),
                    .init(color: .black.opacity(0), location: 0.3),
                    .init(color: .black.opacity(0), location: 0.45),
                    .init(color: Color(red: 12 / 255, green: 15 / 255, blue: 16 / 255).opacity(0.92), location: 1),
                ], startPoint: .top, endPoint: .bottom)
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
            Text(verbatim: channel.screen ?? ToyWords.channel(channel.number))
                .kitFont(.title3)
                .monospacedDigit()
            Spacer(minLength: Spacing.s16)
            if channel.network.wordmark.isEmpty {
                Text(verbatim: channel.network.name)
                    .kitFont(.bodySm, weight: .medium)
            } else {
                LogoMark(network: channel.network.wordmark, name: channel.network.name)
                    .frame(maxWidth: 112, maxHeight: 15, alignment: .trailing)
                    // The web's `<NetworkWordmark>` (`brightness-0 invert`): dark
                    // TMDB wordmarks read white over the TV backdrop.
                    .colorMultiply(.black)
                    .colorInvert()
            }
        }
        .foregroundStyle(.white)
        .shadow(color: .black.opacity(0.6), radius: 4, y: 1)
        .padding(.horizontal, Spacing.s20)
        .padding(.top, Spacing.s16)
    }

    private var foot: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            TitleArt(
                logo: channel.show.logo,
                title: channel.show.title,
                variant: .card,
                box: pose == .wide ? CGSize(width: 240, height: 58) : CGSize(width: 200, height: 48)
            )
            ShowFacts(tile: channel.show)
            ToyOpenButton(id: channel.show.id, title: channel.show.title, color: channel.show.color, source: "whats-on", words: channel.open)
        }
        .padding(pose == .wide ? Spacing.s24 : Spacing.s20)
    }
}
