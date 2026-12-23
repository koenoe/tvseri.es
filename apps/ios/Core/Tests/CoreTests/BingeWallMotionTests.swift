import CoreGraphics
import Foundation
import Testing
@testable import Core

/// What to binge's movement: a wall between two lengths and a picture
/// between its tile and the whole wall, at every size the app draws.
struct BingeWallMotionTests {
    private static let sizes = [CGSize(width: 340, height: 520), CGSize(width: 330, height: 580), CGSize(width: 609, height: 700), CGSize(width: 825, height: 460)]
    private static let minutes: [[Double]] = [[324, 156, 132], [492, 474, 462, 390], [2820, 2580, 1980, 1620], [4620, 4260, 4200, 3600]]

    @Test(arguments: sizes)
    func eachWallFillsTheWholeAtItsOwnLength(_ size: CGSize) {
        let zoom = BingeWallZoom(Self.minutes, in: size)
        for index in Self.minutes.indices {
            let layer = zoom.layer(index, at: Double(index))
            #expect(abs(layer.scale - 1) < 1e-9)
            #expect(layer.opacity == 1 && layer.words == 1 && layer.name == 1)
            #expect(layer.cut.rect == CGRect(origin: .zero, size: size))
        }
    }

    /// The corner it shrinks into is the one the longer wall leaves for it.
    @Test(arguments: sizes)
    func aShorterWallLandsInTheCornerLeftForIt(_ size: CGSize) throws {
        let zoom = BingeWallZoom(Self.minutes, in: size)
        for index in 1..<Self.minutes.count {
            let layer = zoom.layer(index - 1, at: Double(index))
            let nest = try #require(zoom.nest(index))
            // In its own points, from the wall's bottom left corner.
            let drawn = CGRect(
                x: layer.cut.rect.minX * layer.scale,
                y: size.height - (size.height - layer.cut.rect.minY) * layer.scale,
                width: layer.cut.rect.width * layer.scale,
                height: layer.cut.rect.height * layer.scale
            )
            #expect(abs(drawn.minX - nest.minX) < 0.01 && abs(drawn.maxX - nest.maxX) < 0.01, "\(drawn) in \(nest)")
            #expect(abs(drawn.minY - nest.minY) < 0.01 && abs(drawn.maxY - nest.maxY) < 0.01, "\(drawn) in \(nest)")
            #expect(layer.words == 0)
            // The walls inside it end where it does, its corner and all.
            for inner in 0..<(index - 1) {
                let small = zoom.layer(inner, at: Double(index))
                let within = try #require(small.within)
                #expect(abs(within.corner * small.scale - layer.cut.corner * layer.scale) < 1e-6)
                #expect(abs(within.rect.maxX * small.scale - drawn.maxX) < 0.01)
                #expect(abs(size.height - (size.height - within.rect.minY) * small.scale - drawn.minY) < 0.01)
            }
        }
    }

    @Test(arguments: sizes)
    func nothingJumpsOnTheWay(_ size: CGSize) {
        let zoom = BingeWallZoom(Self.minutes, in: size)
        var before = Self.minutes.indices.map { zoom.layer($0, at: -0.1) }
        for step in stride(from: -0.1, through: 3.1, by: 0.005) {
            let now = Self.minutes.indices.map { zoom.layer($0, at: step) }
            for (index, (old, new)) in zip(before, now).enumerated() where old.opacity == 1 && new.opacity == 1 {
                #expect(abs(new.scale / old.scale - 1) < 0.02, "wall \(index) at \(step)")
                #expect(abs(new.words - old.words) < 0.02 && abs(new.name - old.name) < 0.02, "wall \(index) at \(step)")
            }
            #expect(now.contains { $0.opacity == 1 }, "an empty wall at \(step)")
            before = now
        }
    }

    /// Up to four walls, a wall down to one picture: none divides by zero.
    @Test(arguments: [[[324.0]], [[324], [492]], [[324, 156], [492], [2820, 2580]], []])
    func fewerWallsAndPicturesStillDraw(_ minutes: [[Double]]) {
        let zoom = BingeWallZoom(minutes, in: CGSize(width: 340, height: 520))
        for place in stride(from: 0.0, through: zoom.last, by: 0.1) {
            for index in minutes.indices {
                let layer = zoom.layer(index, at: place)
                #expect(layer.scale.isFinite && layer.cut.rect.width.isFinite && (0...1).contains(layer.opacity))
            }
        }
    }

    @Test func twoFingersHoldAPictureAsBigAsTheySpreadIt() {
        let zoom = BingeWallZoom(Self.minutes, in: Self.sizes[0])
        for start in stride(from: 0.0, through: 3.0, by: 0.25) {
            #expect(abs(zoom.pinched(from: start, by: 1) - start) < 1e-9)
            for spread in [0.8, 0.95, 1.05, 1.2] {
                let place = zoom.pinched(from: start, by: spread)
                guard (0.0...zoom.last).contains(place) else { continue }
                let index = min(Int(start), 2)
                let grown = zoom.layer(index, at: place).scale / zoom.layer(index, at: start).scale
                #expect(abs(grown - spread) < 1e-6, "from \(start), spread \(spread)")
            }
        }
    }

    @Test func theEndsGiveAndEveryReleaseLandsOnAWall() {
        #expect(BingeWallZoom.held(1.4, last: 3) == 1.4)
        #expect(BingeWallZoom.held(-5, last: 3) > -0.12 && BingeWallZoom.held(-5, last: 3) < BingeWallZoom.held(-0.5, last: 3))
        #expect(BingeWallZoom.held(9, last: 3) < 3.12 && BingeWallZoom.held(9, last: 3) > BingeWallZoom.held(3.5, last: 3))
        #expect(BingeWallZoom.landing(from: 1.2, speed: 0, last: 3) == 1)
        #expect(BingeWallZoom.landing(from: 1.2, speed: 4, last: 3) == 2)
        #expect(BingeWallZoom.landing(from: 1.8, speed: -4, last: 3) == 1)
        #expect(BingeWallZoom.landing(from: 3.1, speed: 40, last: 3) == 3)
        #expect(BingeWallZoom.landing(from: -0.1, speed: -40, last: 3) == 0)
    }

    /// At any size a picture takes the whole width from the top and enough of
    /// the height, and only the least height ever cuts its sides.
    @Test func aPictureIsNeverCutAtItsSidesForItsShape() {
        for width in stride(from: 80.0, through: 900, by: 20) {
            for height in stride(from: 80.0, through: 900, by: 20) {
                let box = CGRect(x: 7, y: 11, width: width, height: height)
                let picture = BingePicture.drawn(in: box.size, hasPoster: true)
                #expect((picture == .poster) == (width / height < 12.0 / 11))
                #expect(BingePicture.drawn(in: box.size, hasPoster: false) == .backdrop)
                for picture in [BingePicture.poster, .backdrop] {
                    let frame = picture.frame(in: box)
                    #expect(abs(frame.midX - box.midX) < 1e-6 && frame.minY <= box.minY)
                    #expect(frame.width >= width - 1e-6 && frame.maxY >= box.minY + height * 0.62 - 1e-6)
                    #expect(frame.width < width + 1e-6 || abs(frame.height - height * 0.62) < 1e-6, "\(picture) cut at its sides in \(box.size)")
                }
            }
        }
    }

    @Test(arguments: [CGRect(x: 2, y: 2, width: 200, height: 120), CGRect(x: 230, y: 300, width: 108, height: 218)], [CGSize(width: 336, height: 516), CGSize(width: 820, height: 456)])
    func aPictureLiesTheSameAtBothEnds(_ tile: CGRect, _ size: CGSize) {
        let card = CGRect(origin: CGPoint(x: 2, y: 2), size: size)
        for hasPoster in [true, false] {
            let flight = BingeCardFlight(tile: tile, card: card, hasPoster: hasPoster)
            let left = BingePicture.drawn(in: tile.size, hasPoster: hasPoster)
            #expect(flight.clip(0) == tile && flight.clip(1) == card)
            #expect((flight.passing ?? flight.picture) == left)
            for picture in [flight.picture, left] {
                #expect(flight.frame(of: picture, 0) == picture.frame(in: tile))
                #expect(flight.frame(of: picture, 1) == picture.frame(in: card))
                // On the way it's still whole across what shows, from its top.
                for grown in stride(from: 0.0, through: 1, by: 0.05) {
                    let clip = flight.clip(grown)
                    let drawn = flight.frame(of: picture, grown)
                    #expect(drawn.minX <= clip.minX + 0.01 && drawn.maxX >= clip.maxX - 0.01 && drawn.minY <= clip.minY + 0.01, "at \(grown)")
                }
            }
        }
        #expect(BingeCardFlight.words(0.5) == 0 && BingeCardFlight.words(1) == 1)
        #expect(BingeCardFlight.passing(0) == 1 && BingeCardFlight.passing(1) == 0)
    }
}
