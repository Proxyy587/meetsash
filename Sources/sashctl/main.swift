import Foundation
import SashCore

let words = Array(CommandLine.arguments.dropFirst())
if words.isEmpty || ["help", "-h", "--help"].contains(words[0]) { print(Command.usage); exit(0) }
var known = ["list", "status", "board", "settings", "feedback"]
#if DEBUG
known.append("test")
#endif
guard known.contains(words[0]) || Command(words: words) != nil else {
    FileHandle.standardError.write(Data("sashctl: unknown command '\(words.joined(separator: " "))'. Try: sashctl help\n".utf8))
    exit(64)
}
guard let reply = ControlSocket.send(words) else {
    FileHandle.standardError.write(Data("sashctl: Sash is not running. Open Sash first.\n".utf8))
    exit(69)
}
print(reply, terminator: "")
exit(reply.hasPrefix("error") ? 1 : 0)
