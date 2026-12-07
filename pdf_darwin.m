// SPDX-License-Identifier: GPL-3.0-only
#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>
#include <math.h>

typedef struct { void *bytes; long length; char *error; } FoldmarkPDF;

// Drawing a captured page does not copy its PDF link annotations. Recreate only
// external web/mail links that passed the HTML renderer's URL policy.
static void appendSafeLinks(CGContextRef context, CGPDFPageRef page, CGRect bounds) {
    CGPDFDictionaryRef dictionary = CGPDFPageGetDictionary(page);
    CGPDFArrayRef annotations = NULL;
    if (!dictionary || !CGPDFDictionaryGetArray(dictionary, "Annots", &annotations)) { return; }
    size_t count = MIN(CGPDFArrayGetCount(annotations), (size_t)10000);
    for (size_t index = 0; index < count; index++) {
        CGPDFDictionaryRef annotation = NULL;
        CGPDFDictionaryRef action = NULL;
        CGPDFArrayRef rectArray = NULL;
        CGPDFStringRef uri = NULL;
        const char *subtype = NULL;
        const char *actionType = NULL;
        if (!CGPDFArrayGetDictionary(annotations, index, &annotation) ||
            !CGPDFDictionaryGetName(annotation, "Subtype", &subtype) || strcmp(subtype, "Link") != 0 ||
            !CGPDFDictionaryGetDictionary(annotation, "A", &action) ||
            !CGPDFDictionaryGetName(action, "S", &actionType) || strcmp(actionType, "URI") != 0 ||
            !CGPDFDictionaryGetString(action, "URI", &uri) ||
            !CGPDFDictionaryGetArray(annotation, "Rect", &rectArray) || CGPDFArrayGetCount(rectArray) != 4) { continue; }
        CGPDFReal coordinates[4];
        BOOL valid = YES;
        for (size_t part = 0; part < 4; part++) {
            if (!CGPDFArrayGetNumber(rectArray, part, &coordinates[part]) || !isfinite(coordinates[part])) { valid = NO; }
        }
        if (!valid) { continue; }
        CGRect rect = CGRectMake(coordinates[0], coordinates[1], coordinates[2] - coordinates[0], coordinates[3] - coordinates[1]);
        if (rect.size.width <= 0 || rect.size.height <= 0 || !CGRectContainsRect(bounds, rect)) { continue; }
        CFStringRef value = CGPDFStringCopyTextString(uri);
        if (!value) { continue; }
        NSString *target = CFBridgingRelease(value);
        NSURL *url = [NSURL URLWithString:target];
        NSString *scheme = url.scheme.lowercaseString;
        if (!url || !([scheme isEqualToString:@"https"] || [scheme isEqualToString:@"http"] || [scheme isEqualToString:@"mailto"])) { continue; }
        rect.origin.y += 842 - bounds.size.height;
        CGPDFContextSetURLForRect(context, (__bridge CFURLRef)url, rect);
    }
}

// Capture each A4-sized source rectangle separately. Clipping one giant PDF
// repeats invisible text in PDF extractors at page boundaries.
static BOOL appendPDFPage(CGContextRef context, NSData *source) {
    CGDataProviderRef provider = CGDataProviderCreateWithCFData((__bridge CFDataRef)source);
    if (!provider) { return NO; }
    CGPDFDocumentRef document = CGPDFDocumentCreateWithProvider(provider);
    CGDataProviderRelease(provider);
    if (!document || CGPDFDocumentGetNumberOfPages(document) != 1) {
        if (document) { CGPDFDocumentRelease(document); }
        return NO;
    }
    CGPDFPageRef page = CGPDFDocumentGetPage(document, 1);
    CGRect bounds = CGPDFPageGetBoxRect(page, kCGPDFMediaBox);
    if (bounds.size.width <= 0 || bounds.size.width > 595 || bounds.size.height <= 0 || bounds.size.height > 842) {
        CGPDFDocumentRelease(document);
        return NO;
    }
    CGPDFContextBeginPage(context, NULL);
    CGContextSaveGState(context);
    CGContextTranslateCTM(context, 0, 842 - bounds.size.height);
    CGContextDrawPDFPage(context, page);
    CGContextRestoreGState(context);
    appendSafeLinks(context, page, bounds);
    CGPDFContextEndPage(context);
    CGPDFDocumentRelease(document);
    return YES;
}

@interface FoldmarkPDFDelegate : NSObject <WKNavigationDelegate>
@property (nonatomic, strong) WKWebView *view;
@property (nonatomic, strong) dispatch_semaphore_t done;
@property (nonatomic, strong) NSMutableData *output;
@property (nonatomic) CGContextRef pdfContext;
@property (nonatomic) size_t pageCount;
@property (nonatomic) FoldmarkPDF result;
@end

@implementation FoldmarkPDFDelegate
- (void)finishWithError:(NSString *)message {
    if (self.pdfContext) { CGContextRelease(self.pdfContext); self.pdfContext = NULL; }
    self.result = (FoldmarkPDF){ .error = strdup(message.UTF8String) };
    self.view.navigationDelegate = nil;
    self.view = nil;
    dispatch_semaphore_signal(self.done);
}
- (void)renderFrom:(CGFloat)start height:(CGFloat)height bottoms:(NSArray<NSNumber *> *)bottoms {
    if (++self.pageCount > 1000) { [self finishWithError:@"PDF has too many pages"]; return; }
    CGFloat end = MIN(start + 842, height);
    if (end < height) {
        CGFloat boundary = 0;
        for (NSNumber *item in bottoms) {
            CGFloat bottom = item.doubleValue + 10;
            if (bottom > start + 400 && bottom < end - 12) { boundary = bottom; }
        }
        if (boundary > 0) { end = boundary; }
    }
    WKPDFConfiguration *configuration = [WKPDFConfiguration new];
    configuration.rect = CGRectMake(0, start, 595, end - start);
    [self.view createPDFWithConfiguration:configuration completionHandler:^(NSData *data, NSError *error) {
        if (!data || error || !appendPDFPage(self.pdfContext, data)) {
            [self finishWithError:error.localizedDescription ?: @"PDF page capture failed"];
            return;
        }
        if (end < height - 0.5) { [self renderFrom:end height:height bottoms:bottoms]; return; }
        CGPDFContextClose(self.pdfContext);
        CGContextRelease(self.pdfContext);
        self.pdfContext = NULL;
        void *copy = malloc(self.output.length);
        if (!copy) { [self finishWithError:@"PDF allocation failed"]; return; }
        memcpy(copy, self.output.bytes, self.output.length);
        self.result = (FoldmarkPDF){ .bytes = copy, .length = (long)self.output.length };
        self.view.navigationDelegate = nil;
        self.view = nil;
        dispatch_semaphore_signal(self.done);
    }];
}
- (void)webView:(WKWebView *)view decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))decisionHandler {
    decisionHandler(action.navigationType == WKNavigationTypeOther && action.request.URL.isFileURL == NO &&
                    [action.request.URL.scheme isEqualToString:@"about"] ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}
- (void)webView:(WKWebView *)view didFailNavigation:(WKNavigation *)navigation withError:(NSError *)error {
    [self finishWithError:error.localizedDescription];
}
- (void)webView:(WKWebView *)view didFinishNavigation:(WKNavigation *)navigation {
    // The generated HTML contains no executable document script. This
    // app-authored query only measures block boundaries for clean page cuts.
    [view evaluateJavaScript:@"({height: document.documentElement.scrollHeight, bottoms: Array.from(document.querySelectorAll('main > *'), e => e.getBoundingClientRect().bottom)})" completionHandler:^(id measurement, NSError *measureError) {
        if (measureError || ![measurement isKindOfClass:NSDictionary.class]) { [self finishWithError:@"PDF layout measurement failed"]; return; }
        CGFloat height = [measurement[@"height"] doubleValue];
        if (height <= 0 || height > 842000) { [self finishWithError:@"PDF document is too long"]; return; }
        NSArray<NSNumber *> *bottoms = [measurement[@"bottoms"] isKindOfClass:NSArray.class] ? measurement[@"bottoms"] : @[];
        self.output = [NSMutableData data];
        CGDataConsumerRef consumer = CGDataConsumerCreateWithCFData((__bridge CFMutableDataRef)self.output);
        CGRect paper = CGRectMake(0, 0, 595, 842);
        self.pdfContext = CGPDFContextCreate(consumer, &paper, NULL);
        CGDataConsumerRelease(consumer);
        if (!self.pdfContext) { [self finishWithError:@"PDF document creation failed"]; return; }
        view.frame = CGRectMake(0, 0, 595, height);
        dispatch_async(dispatch_get_main_queue(), ^{ [self renderFrom:0 height:height bottoms:bottoms]; });
    }];
}
@end

// Called from a Go worker goroutine. WebKit creation and callbacks stay on the
// AppKit main queue; the caller waits without blocking that queue.
FoldmarkPDF foldmarkCreatePDF(const char *html) {
    FoldmarkPDFDelegate *delegate = [FoldmarkPDFDelegate new];
    delegate.done = dispatch_semaphore_create(0);
    dispatch_async(dispatch_get_main_queue(), ^{
        WKWebViewConfiguration *config = [WKWebViewConfiguration new];
        config.websiteDataStore = [WKWebsiteDataStore nonPersistentDataStore];
        config.defaultWebpagePreferences.allowsContentJavaScript = NO;
        delegate.view = [[WKWebView alloc] initWithFrame:CGRectMake(0, 0, 595, 842) configuration:config];
        delegate.view.navigationDelegate = delegate;
        [delegate.view loadHTMLString:[NSString stringWithUTF8String:html] baseURL:nil];
    });
    if (dispatch_semaphore_wait(delegate.done, dispatch_time(DISPATCH_TIME_NOW, 30 * NSEC_PER_SEC)) != 0) {
        dispatch_async(dispatch_get_main_queue(), ^{ delegate.view.navigationDelegate = nil; delegate.view = nil; });
        return (FoldmarkPDF){ .error = strdup("WebKit PDF rendering timed out") };
    }
    return delegate.result;
}

// The packaged smoke checks the final PDF, after page composition, rather than
// trusting the HTML input or WebKit's intermediate PDF.
int foldmarkPDFSmokeLinks(const void *bytes, long length) {
    if (!bytes || length <= 0) { return 0; }
    NSData *data = [NSData dataWithBytes:bytes length:(NSUInteger)length];
    CGDataProviderRef provider = CGDataProviderCreateWithCFData((__bridge CFDataRef)data);
    if (!provider) { return 0; }
    CGPDFDocumentRef document = CGPDFDocumentCreateWithProvider(provider);
    CGDataProviderRelease(provider);
    if (!document) { return 0; }
    NSSet<NSString *> *expected = [NSSet setWithArray:@[@"mailto:reader@example.com", @"mailto:team@example.com", @"https://example.com/check"]];
    NSMutableSet<NSString *> *found = [NSMutableSet set];
    BOOL valid = YES;
    for (size_t pageIndex = 1; pageIndex <= CGPDFDocumentGetNumberOfPages(document); pageIndex++) {
        CGPDFPageRef page = CGPDFDocumentGetPage(document, pageIndex);
        CGPDFArrayRef annotations = NULL;
        if (!CGPDFDictionaryGetArray(CGPDFPageGetDictionary(page), "Annots", &annotations)) { continue; }
        for (size_t index = 0; index < CGPDFArrayGetCount(annotations); index++) {
            CGPDFDictionaryRef annotation = NULL;
            CGPDFDictionaryRef action = NULL;
            CGPDFArrayRef rect = NULL;
            CGPDFStringRef uri = NULL;
            CGPDFReal coordinates[4];
            const char *subtype = NULL;
            const char *actionType = NULL;
            if (!CGPDFArrayGetDictionary(annotations, index, &annotation) ||
                !CGPDFDictionaryGetName(annotation, "Subtype", &subtype) || strcmp(subtype, "Link") != 0 ||
                !CGPDFDictionaryGetDictionary(annotation, "A", &action) ||
                !CGPDFDictionaryGetName(action, "S", &actionType) || strcmp(actionType, "URI") != 0 ||
                !CGPDFDictionaryGetString(action, "URI", &uri) ||
                !CGPDFDictionaryGetArray(annotation, "Rect", &rect) || CGPDFArrayGetCount(rect) != 4) { valid = NO; break; }
            for (size_t part = 0; part < 4; part++) {
                if (!CGPDFArrayGetNumber(rect, part, &coordinates[part]) || !isfinite(coordinates[part])) { valid = NO; }
            }
            CGRect area = CGRectMake(coordinates[0], coordinates[1], coordinates[2] - coordinates[0], coordinates[3] - coordinates[1]);
            CGRect pageBounds = CGPDFPageGetBoxRect(page, kCGPDFMediaBox);
            if (!valid || area.size.width <= 0 || area.size.height <= 0 || !CGRectContainsRect(pageBounds, area)) { valid = NO; break; }
            CFStringRef value = CGPDFStringCopyTextString(uri);
            if (!value) { valid = NO; break; }
            NSString *target = CFBridgingRelease(value);
            if (![expected containsObject:target] || [found containsObject:target]) { valid = NO; break; }
            [found addObject:target];
        }
        if (!valid) { break; }
    }
    CGPDFDocumentRelease(document);
    return valid && [found isEqualToSet:expected];
}
