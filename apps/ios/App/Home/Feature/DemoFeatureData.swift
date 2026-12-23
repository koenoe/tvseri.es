#if DEBUG
import Core
import Foundation

/// Today's feature, one of each kind the app draws, for the snapshot tests
/// (HomeFeatureSnapshotTests): the contract fixtures' parts
/// (`contract/app/home/feature-*.json`) with production's art for their
/// series, so the cards draw real pictures. The countdown's air day is two
/// days from now, so its count reads as it would. Debug builds only.
nonisolated enum DemoFeatureData {
    /// Throws when a blob no longer reads as production's answer, so a
    /// model change names the key it left behind.
    static func feature(_ kind: Home.Feature.Kind, now: Date = .now) throws -> Home.Feature? {
        let json: String? = switch kind {
        case .archive: archive
        case .stills: stills
        case .didYouKnow: didYouKnow
        case .countdown: countdown(now: now)
        case .unknown: nil
        }
        return try json.map { try JSONDecoder().decode(Home.Feature.self, from: Data($0.utf8)) }
    }

    private static func countdown(now: Date) -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = .gmt
        formatter.dateFormat = "yyyy-MM-dd"
        let day = formatter.string(from: now.addingTimeInterval(2 * 86_400))
        return #"""
{"archive":null,"countdown":{"items":[{"airDate":"\#(day)","backdrop":"https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/sCn3qAUCbDOcPJcNvjdq7z06Eg2.jpg","color":"#180808","facts":["Dec 2","Season 5"],"hasAired":true,"id":215943,"label":"","line":"","logo":"https://image.tmdb.org/t/p/w500/znX5X9HQQPRUNL1EIKAcrCjX5jd.png","logoRatio":null,"meta":[{"icon":"calendar","kind":"date","text":"Dec 2"},{"icon":"season","kind":"seasons","text":"Season 5"}],"poster":"https://image.tmdb.org/t/p/w300_and_h450_bestv2/rfTvW2h1k7LHWz9qYTC3kXUAOQZ.jpg","title":"The Traitors"}],"links":[{"open":"Open The Traitors: The Celebrity Edition Returns"}]},"didYouKnow":null,"stills":null,"kind":"countdown","label":"Next big premiere"}
"""#
    }

    private static let archive = #"""
{"archive":{"line":"Five seasons, one city, every institution in it. The oldest series in the all-time top 5, and the one nobody is talking about this week.","show":{"airDate":"","backdrop":"https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/aQTtua5pG490fMfeKgtYg5B853e.jpg","color":"#080808","facts":["2002","5 seasons","Crime"],"id":1438,"label":"","line":"","logo":"https://image.tmdb.org/t/p/w500/5ovMKL562PtlMgwXjVsM5T9F8Hz.png","logoRatio":null,"poster":"https://image.tmdb.org/t/p/w300_and_h450_bestv2/4lbclFySvugI51fwsyxBTOm4DqK.jpg","title":"The Wire","hasAired":true,"meta":[{"icon":"calendar","kind":"date","text":"2002"},{"icon":"season","kind":"seasons","text":"5 seasons"},{"icon":"tag","kind":"genres","text":"Crime"}]},"why":"24 years old, not trending this week","open":"Open The Wire"},"countdown":null,"didYouKnow":null,"stills":null,"kind":"archive","label":"From the archive"}
"""#

    private static let stills = #"""
{"archive":null,"countdown":null,"didYouKnow":null,"stills":{"facts":"10 episodes, June 2023","season":{"number":2,"poster":"https://image.tmdb.org/t/p/w300_and_h450_bestv2/eKfVzzEazSIjJMrw9ADa2x8ksLz.jpg"},"show":{"airDate":"","backdrop":"https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/aJtG4txtmiRHwAAqENQHZvBs6kY.jpg","color":"#41464b","facts":["2022–","4 seasons","Comedy"],"id":136315,"label":"","line":"","logo":"https://image.tmdb.org/t/p/w500/8ZTz2Wj0lE5WoSOqRG8GarhhnY4.png","logoRatio":null,"poster":"https://image.tmdb.org/t/p/w300_and_h450_bestv2/eKfVzzEazSIjJMrw9ADa2x8ksLz.jpg","title":"The Bear","hasAired":true,"meta":[{"icon":"calendar","kind":"date","text":"2022–"},{"icon":"season","kind":"seasons","text":"4 seasons"},{"icon":"tag","kind":"genres","text":"Comedy"}]},"stills":[{"code":"E01","episodeNumber":1,"image":"https://image.tmdb.org/t/p/w454_and_h254_bestv2/bV51sdguQRlPyXGnvYXrQ6vqfeL.jpg","label":"The Bear S02E01 Beef"},{"code":"E02","episodeNumber":2,"image":"https://image.tmdb.org/t/p/w454_and_h254_bestv2/qolqC6exsNzIWEXKxdtzJUP6fTa.jpg","label":"The Bear S02E02 Pasta"},{"code":"E03","episodeNumber":3,"image":"https://image.tmdb.org/t/p/w454_and_h254_bestv2/nX3Ss4VHQzI9VkjgbcrCMpu9Q1.jpg","label":"The Bear S02E03 Sundae"},{"code":"E04","episodeNumber":4,"image":"https://image.tmdb.org/t/p/w454_and_h254_bestv2/iLEWUEG5nOZQeNeUY6dKPjuxdOn.jpg","label":"The Bear S02E04 Honeydew"},{"code":"E05","episodeNumber":5,"image":"https://image.tmdb.org/t/p/w454_and_h254_bestv2/gohsyAFvncNUy04R4KAH51BVxHm.jpg","label":"The Bear S02E05 Pop"},{"code":"E06","episodeNumber":6,"image":"https://image.tmdb.org/t/p/w454_and_h254_bestv2/50p0dmUPIW1apDiirprhS0YvNch.jpg","label":"The Bear S02E06 Fishes"}],"title":"The Bear, season 2 in stills","open":"Open The Bear"},"kind":"stills","label":"One season in stills"}
"""#

    private static let didYouKnow = #"""
{"archive":null,"countdown":null,"didYouKnow":{"facts":[{"open":"Open Better Call Saul","show":{"airDate":"","backdrop":"https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/t15KHp3iNfHVQBNIaqUGW12xQA4.jpg","color":"#080808","facts":["2015","6 seasons","Crime"],"id":60059,"label":"","line":"","logo":"https://image.tmdb.org/t/p/w500/hwxBWyoeTefjafeqkIONxl0mXUV.png","logoRatio":null,"poster":"https://image.tmdb.org/t/p/w300_and_h450_bestv2/fC2HDm5t0kHl7mTm7jxMR31b7by.jpg","title":"Better Call Saul","hasAired":true,"meta":[{"icon":"calendar","kind":"date","text":"2015"},{"icon":"season","kind":"seasons","text":"6 seasons"},{"icon":"tag","kind":"genres","text":"Crime"}]},"text":"One episode a night, and Better Call Saul lasts about two months.","unit":"hours","value":"47"},{"open":"Open The Sopranos","show":{"airDate":"","backdrop":"https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/lNpkvX2s8LGB0mjGODMT4o6Up7j.jpg","color":"#080808","facts":["1999–2007","6 seasons","Crime"],"id":1398,"label":"","line":"","logo":"https://image.tmdb.org/t/p/w500/mfIihXrXUHmca7k7cYGupu6DGXQ.png","logoRatio":null,"poster":"https://image.tmdb.org/t/p/w300_and_h450_bestv2/rTc7ZXdroqjkKivFPvCPX0Ru7uw.jpg","title":"The Sopranos","hasAired":true,"meta":[{"icon":"calendar","kind":"date","text":"1999–2007"},{"icon":"season","kind":"seasons","text":"6 seasons"},{"icon":"tag","kind":"genres","text":"Crime"}]},"text":"The Sopranos first aired on Jan 10, 1999. Its last episode came eight years later.","unit":"years on air","value":"8"},{"open":"Open The Office","show":{"airDate":"","backdrop":"https://image.tmdb.org/t/p/w1920_and_h1080_multi_faces/mLyW3UTgi2lsMdtueYODcfAB9Ku.jpg","color":"#181818","facts":["2005","9 seasons","Comedy"],"id":2316,"label":"","line":"","logo":"https://image.tmdb.org/t/p/w500/zWozteGoJM0NhHj5lhXSqhu6rUA.png","logoRatio":null,"poster":"https://image.tmdb.org/t/p/w300_and_h450_bestv2/dg9e5fPRRId8PoBE0F6jl5y85Eu.jpg","title":"The Office","hasAired":true,"meta":[{"icon":"calendar","kind":"date","text":"2005"},{"icon":"season","kind":"seasons","text":"9 seasons"},{"icon":"tag","kind":"genres","text":"Comedy"}]},"text":"The Office averaged 22 episodes a season over nine seasons.","unit":"episodes","value":"201"}]},"stills":null,"kind":"did-you-know","label":"Did you know"}
"""#
}
#endif
