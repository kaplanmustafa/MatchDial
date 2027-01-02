import ActivityKit
import Foundation

struct MatchDialActivityAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var kickoff: Date
        var score: String?
        var status: String
        var staleLabel: String
        var kickoffLabel: String
    }
    var matchId: String
    var home: String
    var away: String
    var homeShort: String
    var awayShort: String
}
