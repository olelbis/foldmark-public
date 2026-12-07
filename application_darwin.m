// SPDX-License-Identifier: GPL-3.0-only
#import <AppKit/AppKit.h>

// Keep standard application visibility actions on AppKit's main thread.
void foldmarkApplicationAction(int action) {
    dispatch_async(dispatch_get_main_queue(), ^{
        switch (action) {
            case 0: [NSApp hide:nil]; break;
            case 1: [NSApp hideOtherApplications:nil]; break;
            case 2: [NSApp unhideAllApplications:nil]; break;
        }
    });
}
