// A second display made of nothing, for Tests/Live/displays.py. It disappears when this process ends.
// CGVirtualDisplay is private to macOS, so it is only used here and never in the app.
#import <Cocoa/Cocoa.h>
@interface CGVirtualDisplayDescriptor : NSObject
@property unsigned int vendorID, productID, serialNum, maxPixelsWide, maxPixelsHigh;
@property (strong) NSString *name; @property CGSize sizeInMillimeters; @property (strong) dispatch_queue_t queue;
@property CGPoint redPrimary, greenPrimary, bluePrimary, whitePoint;
@end
@interface CGVirtualDisplayMode : NSObject
- (instancetype)initWithWidth:(unsigned)w height:(unsigned)h refreshRate:(double)r;
@end
@interface CGVirtualDisplaySettings : NSObject
@property unsigned int hiDPI; @property (strong) NSArray *modes;
@end
@interface CGVirtualDisplay : NSObject
@property (readonly) unsigned int displayID;
- (instancetype)initWithDescriptor:(CGVirtualDisplayDescriptor *)d;
- (BOOL)applySettings:(CGVirtualDisplaySettings *)s;
@end

static CGVirtualDisplay *display;
static void place(int x, int y) {
    CGDisplayConfigRef c;
    if (CGBeginDisplayConfiguration(&c)) return;
    CGConfigureDisplayOrigin(c, display.displayID, x, y);
    CGCompleteDisplayConfiguration(c, kCGConfigureForAppOnly);
}
static void on(void) {
    CGVirtualDisplayDescriptor *d = [NSClassFromString(@"CGVirtualDisplayDescriptor") new];
    d.name = @"Sash test display"; d.vendorID = 0x5a5a; d.productID = 0x1301; d.serialNum = 1; d.maxPixelsWide = 1920; d.maxPixelsHigh = 1080;
    d.sizeInMillimeters = CGSizeMake(530, 300); d.queue = dispatch_get_main_queue();
    d.redPrimary = CGPointMake(.64, .33); d.greenPrimary = CGPointMake(.3, .6); d.bluePrimary = CGPointMake(.15, .06); d.whitePoint = CGPointMake(.3127, .329);
    display = [[NSClassFromString(@"CGVirtualDisplay") alloc] initWithDescriptor:d];
    CGVirtualDisplaySettings *s = [NSClassFromString(@"CGVirtualDisplaySettings") new];
    s.hiDPI = 0; s.modes = @[[[NSClassFromString(@"CGVirtualDisplayMode") alloc] initWithWidth:1920 height:1080 refreshRate:60]];
    [display applySettings:s];
}
int main(void) { @autoreleasepool {
    char line[200];
    while (fgets(line, sizeof line, stdin)) { @autoreleasepool {
        int x = 0, y = 0;
        if (!strncmp(line, "on", 2)) on();
        else if (!strncmp(line, "off", 3)) display = nil;
        else if (sscanf(line, "place %d %d", &x, &y) == 2) place(x, y);
        [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:1]];
        CGRect b = display ? CGDisplayBounds(display.displayID) : CGRectZero;
        printf("%g %g %g %g\n", b.origin.x, b.origin.y, b.size.width, b.size.height); fflush(stdout);
    } }
} return 0; }
