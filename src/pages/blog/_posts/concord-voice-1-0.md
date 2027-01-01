---
title: "Concord Voice 1.0 Is Out. Now What?"
description: "Concord Voice 1.0 is available for Windows, macOS and Linux, on our service or on a server you run yourself. Here's what's in it, and what isn't yet."
pubDate: 2027-01-01
category: "Company"
tags: ["company"]
readingTime: 3
slug: "concord-voice-1-0"
---

*We said "hopefully January 2027." It's January 1.*

Back when we explained why this isn't just another clone of something you already have, we wrote that we were marching toward a 1.0 in (hopefully) January 2027. If you've ever worked on software, you know what "hopefully" is doing in that sentence. It's holding the roof up.

Anyway. It's out.

Concord Voice 1.0 is a private place for your people: text, voice, video and screen sharing, on Windows, macOS and Linux. Messages, files and calls are end-to-end encrypted, and there's no setting that turns that off. You can use it on our service, or you can run the server yourself on a machine you control.

## What you get

- **Your password stays on your device** - when you sign in, the app proves you know your password without sending it to us. What we do receive is derived from it, so a weak password can still be guessed. Math is great, but it can't save "password123."
- **Passkeys and security keys** - sign in with a passkey, and use a security key, Windows Hello or Touch ID as your second factor.
- **Calls you can move around** - pop a call out into its own window with cameras, people and shared screens. On macOS and Windows 11, sharing one window can carry that app's sound and nothing else.
- **Places to find people** - public servers can list themselves in Airspace, our directory, and group DMs hold up to 25 people.
- **Your own server** - Self-Hosted hits 1.0 too, and every premium app feature is free on it.

## What isn't in 1.0

Does "1.0" mean it's finished?

No.

The phone apps are still in a very rough beta. They do messages. They don't do voice calls or push notifications yet, which is a funny thing to admit when "voice" is in our name, so we'd rather you read it here than find out on the bus. They aren't in the App Store or Google Play yet either, and we'll give you a date when we have one we believe.

We wanted to push these out sooner and be part of our v1.0 release but complications and the disarray of reprioritizations that happen when there's a new security disclosure somewhere in the software world (like dependencies) every other day made it so we pushed this off. The biggest hurdles and challenges are the native codebases that must be built from scratch to run on mobile devices, and if you've ever worked in C++ or Rust (then sit those on top of Swift and Kotlin), you know how much of a pain in the ass that can be to build.

There will be bugs, too. Until this week, changing your password in Settings failed with a mostly quiet error before it sent anything anywhere. Tho, if you want to be technical about it, that was the most private password change we've ever shipped. It works now.

## If you've been with us through the beta

Thank you. You found the weird stuff, you reported it, and you put up with an ungodly number of update prompts (our changelog carries the receipts).

One thing to do today: **update every device.** Once your account moves to the new sign-in, app versions before 0.7.0 can't sign in to it.

Founders Pricing is still 50% off, and signup is open until July 1, 2027. The price stays locked forever while your subscription stays active and your account stays in good standing. Paid plans need a US billing address, and here's why:

Every place has its own rules for handling people's data, and most of them want it done their way. We probably could meet most of the controls GDPR requires if an auditor walked in today, but there's things like having agents/representatives and taxes and data segmentation etc etc that we can't do just yet. We're a small (2-person) company, so we built Concord Voice for the US, and we'd rather do one country right than a dozen half-assed (we really don't have the money to pay for agents, servers in Europe, etc right now, please forgive me lol). We will support more global users as we build out our platform, should y'all accept us as worthy of your time, disk space, and a subscription.

[Download Concord Voice](/download), or [run your own server](/self-hosting). If something breaks, tell us in [Feedback](https://github.com/Concord-Voice/Feedback). We read it.

Sincerely,  
Mark Rogers  
Co-Founder  
Person Who Wrote "Hopefully" in Public
