// SPDX-License-Identifier: GPL-3.0-only
#import <AppKit/AppKit.h>

// Publish both representations in one item so applications choose rich HTML
// when supported and readable plain text otherwise.
int foldmarkWriteFormattedPasteboard(const char *html, const char *plain) {
    @autoreleasepool {
        NSString *rich = [NSString stringWithUTF8String:html];
        NSString *fallback = [NSString stringWithUTF8String:plain];
        if (rich == nil || fallback == nil) { return 0; }
        NSPasteboardItem *item = [[NSPasteboardItem alloc] init];
        if (![item setString:rich forType:NSPasteboardTypeHTML] ||
            ![item setString:fallback forType:NSPasteboardTypeString]) { return 0; }
        NSPasteboard *board = [NSPasteboard generalPasteboard];
        [board clearContents];
        return [board writeObjects:@[item]] ? 1 : 0;
    }
}

// Code blocks intentionally expose only plain text, never Markdown fences or HTML.
int foldmarkWritePlainPasteboard(const char *plain) {
    @autoreleasepool {
        NSString *text = [NSString stringWithUTF8String:plain];
        if (text == nil) { return 0; }
        NSPasteboardItem *item = [[NSPasteboardItem alloc] init];
        if (![item setString:text forType:NSPasteboardTypeString]) { return 0; }
        NSPasteboard *board = [NSPasteboard generalPasteboard];
        [board clearContents];
        return [board writeObjects:@[item]] ? 1 : 0;
    }
}
