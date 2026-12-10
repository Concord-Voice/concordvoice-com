---
title: "No, Encryption Isn't Dead"
description: "AI, quantum computers, the NSA, and a P=NP rumor all walked into the same week. Should you be scared? (Short answer: no. Long answer: hope you're ready for some math.)"
pubDate: 2026-12-09
category: "Security"
tags: ["security", "encryption"]
readingTime: 27
slug: "no-encryption-isnt-dead"
---

If you've been anywhere near the internet in the first week of December, your feed probably looked something like this:

- [Elon Musk helped spread a rumor that an AI lab had cracked online banking's encryption. Then Anthropic warned about the locks meant to replace it](https://fortune.com/2026/12/01/elon-musk-rsa-encryption-rumor-anthropic-claude-post-quantum-lattice-cryptography/) (Fortune, Dec 1)
- [Amid Encryption Rumors, Anthropic Reveals AI-Found Attack on PQC](https://www.securityweek.com/amid-encryption-rumors-anthropic-reveals-ai-found-attack-on-pqc/) (SecurityWeek, Dec 1)
- [NSA urges 'immediate' shift to post-quantum encryption for National Security Systems](https://breakingdefense.com/2026/12/nsa-urges-immediate-shift-to-post-quantum-encryption-for-national-security-systems/) (Breaking Defense, Dec 2)
- [NSA pushes post-quantum cryptography, but quantum computers not the cause](https://www.theregister.com/security/2026/12/02/nsa-pushes-post-quantum-cryptography-but-quantum-computers-not-the-cause/5314095) (The Register, Dec 2)
- [NSA urges immediate post-quantum shift after AI labs report cryptography breakthroughs](https://www.csoonline.com/article/4256210/nsa-urges-immediate-post-quantum-shift-after-ai-labs-report-cryptography-breakthroughs.html) (CSO Online, Dec 3)
- [NSA Urges Immediate Post-Quantum Migration After Undisclosed AI Cryptography Discoveries](https://thehackernews.com/2026/12/nsa-urges-immediate-post-quantum.html) (The Hacker News, Dec 3)

And capping it all off, the CEO of Cloudflare posting four words on X: "Do not ignore this."

No, no, nope, no. We're not doing this.

This month's devlog is all about how encryption actually works, what actually happened, and what we're doing about it at Concord Voice. Hope you're ready for some math.

## The Bottom Line Up Front

Let's get the important part out of the way first, because I know half of you are going to stop reading after two paragraphs (I see you in the analytics, I see all of you).

**Your encryption is fine today.** Your bank is fine. Your Concord Voice messages are fine (the quantum-proofing is still ahead of us, and we'll get to that). Nobody broke AES. Nobody broke RSA. Not publicly, anyway. Two AI labs *did* confirm on December 5th that their models found weaknesses in some of the cryptography that protects the internet, and in the same breath said those weaknesses "aren't an immediate threat to the public." And nobody, and I cannot stress this enough, solved P versus NP.

But Mark, the NSA literally said "immediately"?

Yep. They did. And that's real, and we're going to talk about why. But "immediately start moving" and "everything is broken right now" are two very different sentences, and the internet spent a whole week treating them like they're the same one.

So here's what actually happened, in order:

- **Back in July** - Anthropic's red team [published research](https://www.anthropic.com/research/discovering-cryptographic-weaknesses) where their Claude model found improved attacks against two cryptographic algorithms: a post-quantum signature candidate called HAWK, and a reduced version of AES. Their own wording was that these "do not currently affect any production systems." Hold that thought, we'll come back to it.
- **Late November** - The rumor mill fires up. On November 25th, computer scientist Scott Aaronson [wrote on his blog](https://scottaaronson.blog/?p=10379) that he was "virtually certain, from multiple reliable sources" that AI labs were sitting on cryptography bombshells, while admitting in the same paragraph he was much less sure what they actually were. Then on the 29th, Elon Musk [replied to a post on X](https://x.com/elonmusk/status/2127095392907248028) claiming a frontier AI lab may have cracked 2048-bit RSA, which protects a huge chunk of the internet, online banking included. His entire reply: "I've heard this from a few people." No paper. No proof. No lab name. Just vibes, delivered to one of the biggest audiences on the internet. (For the record, Aaronson's own follow-ups that week said the breakthrough he'd heard about wouldn't put any currently deployed encryption in imminent danger, and [on the 30th](https://scottaaronson.blog/?p=10405) he pointed to Anthropic's lattice papers as the thing he meant. And [on December 5th](https://scottaaronson.blog/?p=10454) he was back to bury a brand-new rumor that OpenAI had proved P=BQP, which OpenAI flat-out denied. The rumor mill does not rest.)
- **November 30th** - Anthropic released [four papers on lattice math](https://github.com/anthropics/formal-math/tree/main/lattices), the math underneath most of the new post-quantum standards, with all of it formally verified in a proof language called Lean. The same day, a group of 20-ish of the most respected cryptographers on the planet, calling themselves the [Cryptography Incident Review Group](https://cirg.org/) (CIRG), published an [initial assessment](https://cirg.org/statements/1/) of those papers.
- **December 2nd** - The NSA put out a [press release](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/) telling the owners, operators, and vendors of National Security Systems to "immediately accelerate" their move to post-quantum cryptography, along with a short advisory called "Immediate Actions to Push Toward Post-Quantum" that is basically a to-do list. Same day, the NSA, CISA, and the Office of the National Cyber Director put out a [joint statement](https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities) saying these advances "do not present an immediate and widespread threat." Translation: calm down. Same day, a group of major tech companies put out a [joint statement](https://www.anthropic.com/news/joint-statement-post-quantum-cryptography) backing the NIST post-quantum standards and pushing for faster migration. It launched with eight names (Amazon, Anthropic, Apple, Cloudflare, Google, Microsoft, OpenAI, and Oracle), and Meta signed on a day later, so it's nine now.
- **December 3rd** - NIST said it had looked at Anthropic's results and ["remains confident"](https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security) in its post-quantum standards. It also told everyone to "aggressively accelerate" their migration and promised a "revised and more aggressive deprecation timeline" for the old, quantum-vulnerable algorithms.
- **December 5th** - Anthropic and OpenAI put out a [joint statement](https://www.anthropic.com/news/joint-statement-cryptography) of their own. While testing unreleased models, both labs separately found "weaknesses in some of the cryptography that protects the internet." They reported them to the government (those are the discoveries the NSA was pointing at on the 2nd), and they're not naming algorithms or publishing methods. Their read: the weaknesses "do not affect NIST's post-quantum standards," they're "unrelated" to the lattice papers, and they "aren't an immediate threat to the public." Both labs are also moving their own systems to post-quantum crypto by the first half of 2027.

And riding on top of all of it, the P=NP rumor mill kicked off too.

None of the sources I read for this post, and I read all of them, claim P equals NP. Not Anthropic. Not CIRG. Not the NSA. Not CISA. We'll get to what P=NP even means further down, and why if it ever *did* happen, you'd hear about it from a lot more than a guy with a blog and strong opinions.

So should you be scared?

No.

Should you be paying attention? Hell yes. Rob Joyce, who spent 34 years at the NSA and ran both their defensive cybersecurity mission and Tailored Access Operations, put it about as well as anybody could ([via Breaking Defense](https://breakingdefense.com/2026/12/nsa-urges-immediate-shift-to-post-quantum-encryption-for-national-security-systems/)): "There is no break of RSA." He followed it by calling this "a strategic call to arms," not a tactical emergency.

That's the whole post in one sentence. Everything after this is me explaining *why* that's the right read.

### So what even is encryption?

Encryption is taking something readable, which we call **plaintext**, running it through a math function with a secret called a **key**, and getting back something unreadable, which we call **ciphertext**. Someone with the right key can reverse it. Someone without it gets garbage.

You use it hundreds of times a day without knowing:

- **The lock icon in your browser** - that's TLS, encrypting traffic between you and the website.
- **Your phone's storage** - encrypted at rest, which is why a stolen phone isn't automatically a stolen life.
- **Your messages** - in Concord Voice, your channel messages, attachments, and voice and video frames are end-to-end encrypted, meaning our servers move the ciphertext around but can't read it. That holds for a database copy, a backup, or an honest operator. An operator who tampers with the running server is a harder problem, and our [threat model](https://github.com/Concord-Voice/Self-Hosted/blob/main/docs/threat-model.md) spells out exactly where today's protection stops.
- **Software updates** - not encryption exactly, but its cousin, digital signatures. That's how your computer knows an update actually came from us and not from some guy named Kevin on a compromised Wi-Fi network.

There's one rule from the 1880s that still governs all of this, and it's my favorite rule in the whole field. A Dutch cryptographer named Auguste Kerckhoffs argued that a cryptosystem should stay secure even if the enemy knows everything about it except the key. Claude Shannon, the father of information theory, put it even more bluntly in 1949: assume "the enemy knows the system being used." People shorten that to "the enemy knows the system."

That's why every algorithm we're going to talk about today is public. AES is public. RSA is public. The new post-quantum stuff is public. The secret is the key, not the recipe. Any vendor that tells you their encryption is secure *because* nobody knows how it works? That's not security, that's a magic trick, and the rabbit is your data.

## A Very Short History of Hiding Things

People have been hiding messages for as long as people have been reading other people's mail. I wrote a whole paper on this during my Master's program (yes, I'm citing myself, it's allowed, I checked), and the history part goes something like this.

**Julius Caesar, first century BCE.** Caesar shifted every letter in a military message forward three places. Use the same trick with a shift of 13, and `Hello World` becomes `Uryyb Jbeyq`.

That shift of 13 has a name today: ROT13. And the "key" is just the number 13. The problem is there are only 25 useful shifts in the alphabet, so a bored teenager with a pencil can break it in an afternoon. A computer breaks it before you finish blinking.

From there, it's an arms race:

- **The Vigenère cipher (1553)** - actually invented by Giovan Battista Bellaso and later credited to Blaise de Vigenère. Use a whole word as the key so the shift changes letter by letter.
- **The Jefferson disk (1790s)** - Thomas Jefferson, a man who apparently had time for everything, built a stack of lettered wheels to scramble messages.
- **The Enigma machine (World War II)** - rotors that turned with every keypress, creating a substitution cipher so complex the Germans thought it was unbreakable.

Wrong.

The Polish Cipher Bureau started cracking it in 1932, handed what they had to the French and British, and Alan Turing and the team at Bletchley Park finished the job. That's the lesson that keeps repeating through this entire post: **every cipher is only as strong as the math the other side hasn't figured out yet.**

### Cryptography goes digital

- **DES, 1977** - the Data Encryption Standard, built by IBM and adopted by the U.S. government. A 56-bit key, which sounded enormous in 1977. By the late 1990s, a purpose-built machine could brute-force it in days. Not because anybody found a clever trick, but because computers got faster.
- **RSA, 1977** - same year, three researchers named Rivest, Shamir, and Adleman came up with the first practical system with *two* keys, building on Diffie and Hellman's public-key idea from the year before. We'll get into that below, because it's the one that matters most for this month's news.
- **AES, 2001** - after an open, public, years-long competition, NIST picked an algorithm called Rijndael in 2000 and published it as the Advanced Encryption Standard in 2001. It's still the workhorse of basically all encryption on the planet today.

### Cryptography today

Everything modern falls into two buckets:

- **Symmetric** - one key does both jobs, locking and unlocking. Fast, cheap, and strong. The catch: both people need the same key, and you have to get it to them somehow without anyone else seeing it.
- **Asymmetric (public-key)** - two keys: a public one you can hand to anybody, and a private one you never share. Slower and more expensive to compute, but it solves the "how do I get you the key" problem.

In practice, nobody picks one. Every real system uses both. Asymmetric crypto is used for the handshake, to agree on or deliver a key, and then symmetric crypto does all the heavy lifting with that key. Encryption protects whoever holds the key. (That's also why "just give the government a backdoor" is such a terrible idea, but that's a rant for another devlog.) Keep that in your head, because it's exactly how Concord works, and it's exactly why the quantum conversation is less scary than the headlines want it to be.

## What Concord Voice Actually Uses

Alright, time to explain this like you're in 8th grade. Not because you're dumb, but because if *I* can't explain it to an 8th grader, I don't actually understand it.

Meet Alice and Bob.

Alice and Bob are the official mascots of cryptography. They've been sending each other secret messages in textbooks since 1978. They have never once met in person. And in the middle sits Eve, the eavesdropper, who reads everything that goes across the wire. Eve is the internet. Eve is your ISP, a sketchy coffee shop router, and, frankly, *us*, the server operator. The whole point of end-to-end encryption is that Eve gets nothing useful even though she sees everything.

### AES: the lockbox

**AES** is a symmetric cipher. Think of it as a steel lockbox with one key. Put the message in, lock it, and only someone with a copy of that exact key can open it.

We use **AES-256-GCM** for your channel messages, your attachments, and (through keys derived from it) your voice and video frames. The "256" is the key size, 256 bits. The "GCM" part means it also detects tampering, so if Eve changes even one bit of the ciphertext, the decryption fails loudly instead of handing Bob a corrupted message.

How strong is 256 bits? It's 2^256 possible keys, or roughly 1.16 × 10^77.

That's within a few powers of ten of the estimated number of atoms in the observable universe (somewhere around 10^78 to 10^82, astronomers, please don't email me). Brute-forcing it isn't "hard." It's physically impossible with any computer that could ever be built out of the matter we have available.

So AES is great. But it has one problem.

How does Bob get the key?

If Alice emails him the key, Eve reads the email. If she texts it, Eve reads the text. You can't encrypt the key with AES, because then you need *another* key, and now you're in a recursive nightmare. This is called the **key distribution problem**, and for most of human history, the answer was "a guy with a briefcase handcuffed to his wrist."

### Key exchange: the paint trick

Here's the 8th-grade version you've probably heard: "Red plus Blue equals Purple, and purple is the key."

That's close. It's not quite right, and the part that's off is the important part, so let me walk through how it really goes.

1. **Alice and Bob publicly agree on a starting color.** Let's say yellow. Eve sees this. That's fine.
2. **Each of them secretly picks their own private color.** Alice picks red. Bob picks blue. Neither one ever shares it.
3. **Each mixes their secret color into the yellow and sends the result across.** Alice sends orange (yellow + red). Bob sends green (yellow + blue). Eve sees the orange and the green.
4. **Each adds their own secret color to what they received.** Alice takes Bob's green and adds her red. Bob takes Alice's orange and adds his blue.
5. **Both end up with the exact same color:** yellow + red + blue. A sort of murky brown. *That* is the shared key.

And Eve? Eve has yellow, orange, and green. To get the final color, she'd have to "un-mix" the paint and pull the red out of the orange. And you can't un-mix paint.

That's the whole trick. Mixing is easy. Un-mixing is hard. In real life, the "paint" is a math operation that's easy to do forwards and incredibly hard to reverse. This is called **Diffie-Hellman key exchange**, and the version we use for account recovery runs on elliptic curves (ECDH, on a curve called P-384).

### RSA: the open padlock

RSA does the job a little differently. Paint is great for two people agreeing on a secret together. RSA is better described as a padlock.

Bob buys a thousand padlocks that all open with *one* key, and he keeps that key in his pocket. He leaves the padlocks, open, on a table in the town square. Anybody, including Eve, can grab one.

Alice puts the AES key in a box, snaps one of Bob's open padlocks shut on it, and mails the box. Now only Bob can open it. Alice can't even reopen it herself.

- **The open padlock** is Bob's **public key**.
- **The key in his pocket** is his **private key**.

Under the hood, the "padlock" is built from two huge prime numbers multiplied together. Multiplying two primes is trivial: your calculator does it instantly. But going backwards, taking that giant product and finding the two primes that made it, is called the **factoring problem**, and for big enough numbers, nobody has a classical computer or algorithm that can do it in any reasonable time.

We use **RSA-4096 with OAEP padding** to wrap, meaning "padlock," each conversation's AES key for every member of that conversation. 4,096 bits of key. Very big padlock.

But Mark, if RSA is so strong, why is everyone freaking out about it?

Because "nobody has a *classical* computer that can do it" has a very important adjective in it.

### Post-quantum cryptography (PQC)

Post-quantum cryptography is a new set of algorithms designed to hold up even against a big, working quantum computer. In 2024, NIST finalized the first standards:

- **ML-KEM** (FIPS 203) - the key encapsulation one. Its job is to replace the padlock and paint tricks for moving keys around.
- **ML-DSA** (FIPS 204) - the signature one, replacing RSA and elliptic-curve signatures for proving who sent what.
- **HQC** - selected by NIST in March 2025 as a backup KEM, specifically because it's built on completely *different* math (error-correcting codes) than ML-KEM (lattices).

Lattice math, really quickly: imagine a giant grid of dots, but in hundreds of dimensions instead of two or three, and slightly skewed. Now I give you a point that's *near* one of the dots, with a little random noise added, and ask you to find the nearest dot. In 2D, that's easy. In 500 dimensions, with noise, it's brutally hard, and as far as anyone knows, it stays hard even for a quantum computer. The fancy name for the noisy version is **Learning With Errors**, LWE, and you're going to hear that acronym a lot this month.

### What we're doing about it: Self-Hosted#46

We've had an [open issue tracking this](https://github.com/Concord-Voice/Self-Hosted/issues/46) in our public Self-Hosted repo for a while, and we updated it on December 1st with the new research in hand, then posted our first ML-KEM versus HQC measurements on the 3rd. Here's our honest inventory:

| What | Used for | Quantum status |
|---|---|---|
| **RSA-OAEP-4096** | Wrapping conversation keys for each member | Vulnerable to Shor's algorithm |
| **ECDH P-384** | Account and social recovery key agreement | Vulnerable to Shor's algorithm |
| **AES-256-GCM** | Messages, attachments, media frames | Safe (about 128-bit strength vs. quantum) |
| **SHA-256 / HKDF / HMAC** | Key derivation, tokens | Safe |
| **Argon2id** | Password hashing | Safe |

Notice the pattern? Every single "vulnerable" line is asymmetric. Every "safe" line is symmetric or hashing. Remember that, because the next section explains exactly why.

## How You Actually Attack Cryptography

Sun Tzu had a line about this, and I used it in my paper: to know your enemy, you have to become your enemy. So let's put on the black hat for a minute. Here's how people actually go after encryption, roughly ordered from "most common" to "most headline-grabbing":

- **Steal the key** - the boring answer, and by far the most common one. Malware on your device, a phished password, a key sitting in a public GitHub repo. Why break a 256-bit lock when someone left the key under the mat?
- **Attack the implementation** - the math is perfect, the code is not. A bug in how a library handles memory, timing, or errors can leak the key. Anthropic's own write-up mentions their model found real bugs in OpenSSL and wolfSSL, two of the most widely used crypto libraries out there.
- **Downgrade it** - trick both sides into using an old, weak algorithm. This is why our PQC plan includes explicit "downgrade rejection" so a malicious server can't quietly pick the legacy path.
- **Brute force** - try every key. Works on Caesar. Worked on DES in the 90s. Does not work on AES-256, see: atoms in the universe.
- **Cryptanalysis** - find a mathematical shortcut so you don't have to try every key. This is where AI just showed up in a big way.
- **Harvest now, decrypt later** - record encrypted traffic *today*, sit on it, and decrypt it in ten or fifteen years when the tools exist. The NSA said it outright in this month's press release: "Adversaries are already collecting encrypted information to decrypt once the capabilities become available."

That last one is the real reason for all the urgency. It's not that your messages are readable today. It's that a message you send today might still matter in 2040.

### Shor's algorithm: why quantum breaks the padlock

In 1994, a mathematician named Peter Shor showed that a big enough quantum computer could factor large numbers, and solve the related math behind elliptic curves, in what's called **polynomial time**. Which is the fancy way of saying "fast enough to actually matter."

The over-simplified version: factoring hides a repeating pattern, a "period," inside the math. Classical computers have to hunt for that pattern basically one guess at a time. A quantum computer can set up a huge number of possibilities in superposition at once and use interference, which is the same physics behind noise-canceling headphones, to make the wrong answers cancel out and the right pattern pop out. Find the period, and the primes fall right out of it.

So: big quantum computer + Shor's algorithm = the RSA padlock opens, and the "un-mix the paint" problem for elliptic curves gets solved too.

But Mark, does that big quantum computer exist?

Not publicly. Nobody has shown a "cryptographically relevant" quantum computer. Today's machines are nowhere close to the size and error correction needed. But "not yet" is not "never," and harvest-now-decrypt-later means "not yet" isn't good enough for anything you need kept secret for a decade or more.

### Grover's algorithm: why AES shrugs it off

There's a second quantum algorithm, **Grover's**, that speeds up brute-force guessing. The catch is it only gives a square-root speedup. Square-rooting 2^256 gets you 2^128.

And 2^128 is *still* completely out of reach. That's why AES-256 sits in the "safe" column on our table. Quantum computers are a sledgehammer for asymmetric crypto and a slightly sharper butter knife for symmetric crypto.

### So what did AI actually do?

Here's where it gets genuinely interesting, and where the headlines got genuinely bad.

**The July research (HAWK and AES).**

- Using a model called Claude Mythos Preview, Anthropic's team found an attack on **HAWK**, a post-quantum *signature candidate* that's still in NIST's evaluation process, not a deployed standard. It knocked a big chunk off the effective security level (the keys stay the same size; they just protect less). Anthropic's write-up says a full key recovery on the smallest, challenge-sized version, HAWK-256, went from an expected 2^64 to about 2^38. In [the paper](https://anthropic.com/document/hawk_key_recovery.pdf), the real parameter sets drop from 2^150 to at most 2^108 for HAWK-512, and from 2^288 to at most 2^182 for HAWK-1024. They actually recovered HAWK-256 keys in a few hours on a single server. The fix is "make the keys bigger." Anthropic says it's specific to HAWK and doesn't touch other NIST lattice schemes. About 60 hours of work, around $100,000 in API cost, and (my favorite detail) the human operator wasn't a lattice expert.
- It also found a faster attack on **AES-128 cut down to 7 of its 10 rounds**, between 200 and 800 times faster than the previous best. Sounds terrifying, right? Except the previous best needed 2^105 chosen plaintexts, which is "completely impractical" in their words, and real AES-128 runs all 10 rounds. The new attack is faster, but it still needs the same 2^105 chosen plaintexts, so by the usual "worst of data, time, and memory" yardstick it is no cheaper overall. Their footnote says even this weakened-version attack "would cost hundreds of millions of dollars to implement."

Translation for the 8th graders: an AI found a better way to pick a lock that has had three of its ten tumblers removed, and it would still cost a fortune to do it.

**The November 30th lattice papers.**

- Four papers, results discovered by an internal Claude research model, all formalized in the Lean proof language by AI models. The headline result is a *quantum* algorithm that attacks certain structured lattice problems (Module-LWE) in "quasi-polynomial" time, under specific conditions.
- The papers' README itself says the algorithms are not practical for the ML-KEM and ML-DSA parameter sets.
- CIRG's read: the attack needs "vastly more computation" than the best previous attacks, which were *already* far beyond practical reach. They describe it as "galactic." They estimate the cost is far above 2^1000 quantum operations, even for the *smallest* ML-KEM parameter set.

2^1000. Sit with that one for a second. Remember the atoms-in-the-universe number from earlier? It looks tiny next to this.

And the speedup only kicks in as one specific dimension of the math grows, while the NIST standards keep that dimension fixed at 256.

So why does it matter at all? Because it's the *direction* that worries people. It's evidence that the structured lattices underneath ML-KEM might be a little weaker, asymptotically, than everyone assumed. CIRG's open question is whether someone can improve this attack enough to actually lower the cost of breaking the real standards. Nobody knows yet. And the same papers also strengthen the theoretical case that *unstructured* lattices are solid, which is good news hiding under the scary news.

Also worth noting: Anthropic says its own work found no improvement in classical attacks on mainstream lattice systems. CIRG does footnote a separate line of classical work, but it is only slightly faster than exponential and is not a practical break.

**Why the timelines moved.**

Here's the actual reason the NSA moved its language to "immediately." In the NSA's own press release, AI companies disclosed "recent discoveries that impact the security of some cryptographic systems currently in use," and the NSA put that alongside the existing quantum threat. On December 5th, Anthropic and OpenAI confirmed those discoveries are real, but they're deliberately keeping the details private. What they *did* say is telling: the weaknesses "are in the underlying mathematics and have always existed," and the new post-quantum standards "rely on different math principles that do not share the same weaknesses." Read that next to our inventory table above. It's one more reason the asymmetric rows are the ones moving first. Nothing public says RSA or elliptic curves are broken today, and Rob Joyce said so flat out. But the *speed* is the story. The joint NSA/CISA/ONCD statement says AI models have started solving previously unsolved math problems, with "real implications" for cryptography. A week of autonomous AI work produced a result that would have been a solid academic paper. An AI found a structural weakness in a signature scheme that human experts had been reviewing for years.

If that's what the research curve looks like in 2026, you don't want to still be running RSA-only key exchange when the next result lands. That's the logic. Not panic. Lead time.

### P=NP, the rumor that wouldn't die

Okay. P versus NP. It's one of the seven Millennium Prize Problems, worth a million dollars from the Clay Mathematics Institute, and it's unsolved.

- **P** is the set of problems a computer can *solve* quickly. Sorting a list. Multiplying two primes.
- **NP** is the set of problems where, if someone hands you an answer, you can *check* it quickly. Sudoku is the classic example: solving a hard one takes forever, checking a filled-in grid takes seconds. Factoring is in NP too: if I hand you the two primes, you multiply them and check.

The question is: are those the same set? If you can check an answer fast, can you always *find* one fast?

Almost every computer scientist alive bets "no." And modern cryptography is basically a giant bet on that "no." Every public-key system we've talked about, RSA, elliptic curves, *and* the new lattice stuff, depends on a problem being easy to check but hard to solve.

If someone proved P=NP, *and* the proof came with a practical, efficient algorithm (that's a big "and"), then yes: public-key crypto as we know it collapses, post-quantum included. That's why our own Self-Hosted#46 notes that a practical general NP solver would also undermine ML-KEM, and that a break that broad is a separate conversation from the quantum migration. You can't PQC your way out of P=NP.

But here's the thing: nobody claimed it. I went through every source. CIRG's statement doesn't mention it. Anthropic's papers don't claim it. The NSA advisory doesn't claim it. The closest anything gets is a CIRG footnote pointing to an [OpenAI preprint from October](https://github.com/openai/math/blob/main/preprints/The-Exponential-Time-Hypothesis-is-False-October-25-2026/paper.pdf) with a title built for screenshots: "The Exponential Time Hypothesis is False." That hypothesis says a classic NP-complete problem, 3-SAT, needs fully exponential time, roughly 2 to the n steps, in the worst case. OpenAI's paper claims an algorithm that's a bit faster than that: still astronomically slow, just not quite fully exponential. If I had to guess where the P=NP rumor came from, it's this. But the paper itself says its result does not mean NP problems in general get faster algorithms. Big news in complexity theory. Nowhere near polynomial. Not P=NP.

<img src="/blog/super-troopers-p-equals-np.webp" alt="Four-panel Super Troopers meme. The chief: I swear to God I'll pistol whip the next guy that says P=NP! Mac: Hey, Farva! What's the name of that OpenAI preprint you like, with the spicy title and all the 3-SAT on it? Farva: You mean the P=NP paper? You're talking about P=NP, right? The troopers hand the chief their pistols." loading="lazy" />

A proof that P=NP would be the single biggest result in the history of computer science. You would not find out about it from a blurry screenshot with a red arrow on it.

[/rant]

## So Where Does That Leave Us?

Let me split it into two lists, because I'm a SOC guy and I love a good list.

### What NOT to be scared of

- **"AES is broken."** It isn't. The AI result was against a weakened 7-round version, and Anthropic says even that would cost hundreds of millions of dollars to pull off.
- **"RSA is broken."** Not publicly, and not today. There's no public quantum computer that can run Shor's at this scale, and the two labs that found new weaknesses this month say they "aren't an immediate threat to the public." Rob Joyce said it flat out: "There is no break of RSA." (He also said that before the labs' statement, so: keep migrating anyway.)
- **"Post-quantum crypto is broken."** The lattice result is a long-term research signal at "galactic" cost. CIRG, the UK NCSC, and NIST all looked at it and said *keep migrating*, and the NSA and nine major tech companies are pushing to move faster, not slower.
- **"P=NP was solved."** No. Citation very much needed.

### What TO be aware of

- **Harvest now, decrypt later is real.** Anything that needs to stay secret for 10+ years and is protected only by RSA or elliptic curves is on a clock.
- **AI is speeding up cryptanalysis.** Not breaking things overnight, but compressing years of research into weeks. That's what changed the tone this month.
- **The boring attacks are still the ones that'll get you.** Stolen keys, phished passwords, and outdated software beat fancy math every single day. Turn on MFA. Update your stuff. Seriously.
- **Agility matters more than any one algorithm.** CIRG's recommendations boil down to: keep moving to PQC, pick the highest security level you can, use hybrids that mix different kinds of math, and build systems that can swap algorithms quickly.
- **You can start today, and the NSA handed you the list.** Their advisory puts it in order: inventory everywhere you use crypto, move TLS to 1.3 (with hybrid post-quantum key exchange where you can), stand up post-quantum certificate authorities, reissue certificates and re-sign your software, update everything, then isolate and monitor whatever can't be upgraded yet. That's a SOC to-do list, not a panic button.

### Our future implementation of PQC

Here's what we're doing, and this is a plan, not a ship date (forward-looking statement, your mileage may vary, all the usual lawyer words).

For a yardstick, look at the NSA's own list. CNSA 2.0, the algorithm suite for National Security Systems, calls for AES-256, ML-KEM-1024, ML-DSA-87, and SHA-384 or better. We're not a National Security System (we're a chat app, calm down), but we already use AES-256, and ML-KEM-1024 is exactly the one we're weighing. Even the older classical list, CNSA 1.0, asks for P-384 curves and RSA of at least 3,072 bits. We use P-384 and RSA-4096.

Now, the order we're doing it in, because it isn't the order you'd guess.

**First, the wire.** Every message and file you send already travels inside two layers: our end-to-end encryption on the inside, and TLS (the lock icon from earlier) wrapped around it on the way to our servers. Remember harvest now, decrypt later? That attack starts by recording traffic *off the wire*. If the TLS handshake around that traffic is post-quantum, a recording made today stays useless even after a big quantum computer shows up, and the end-to-end layer inside gets a second wall in front of it. It's also the faster win: the TLS libraries already ship the post-quantum math, so most of the work is upgrading servers and turning it on, not inventing anything. (Live calls take a different road, which I'll get to in a second.) So this part is getting expedited:

- **TLS 1.3 everywhere** - the connections between your apps and our servers, including the relay that carries your voice when a direct connection can't be made, move to TLS 1.3 and nothing older.
- **Post-quantum key exchange** - those connections negotiate a hybrid called X25519MLKEM768: a classical X25519 key exchange and an ML-KEM-768 one, combined, so the connection holds as long as either one does. Modern browsers and Chromium-based apps already offer it. Our job is making sure every server on our side answers it.
- **Self-hosters too** - the self-hosted install will check whether your server can speak post-quantum TLS, and walk you through getting there if it can't.
- **Voice and video come next** - live media rides a cousin of TLS called DTLS. Making it post-quantum takes DTLS 1.3 *and* a post-quantum key exchange that both ends actually negotiate, and the media server library we build on doesn't support DTLS 1.3 yet. When it does, that layer follows. The audio and video frames inside are already end-to-end encrypted with AES-256 either way.

**Then, the end-to-end layer.** It matters, especially for messages sitting encrypted on our servers. But the realistic threat there is a quantum computer big enough to run Shor's, and nobody has one. (We certainly aren't getting one. We asked. The budget laughed.) So we're taking this part deliberately instead of fast, because it sits on top of a much larger overhaul of our security architecture that has to land first, and that work is long, careful, and not something we're going to rush. When it's our turn, here's the plan:

- **Hybrid key wrapping** - we're comparing ML-KEM-1024 and HQC for wrapping each conversation's key. The plan is a hybrid that combines a classical secret and a post-quantum one into *one* envelope, so your conversation key stays safe as long as at least one of them holds.
- **Fresh keys at cutover** - the move happens with a new conversation key version (we call them epochs), and your voice and video keys get derived from that fresh key.
- **No silent downgrades** - envelopes are versioned and authenticated, so neither a compromised server nor an out-of-date client can quietly push you back to the RSA-only path.
- **Every client, not just one** - Desktop, iOS, and Android all have to speak the new format before it becomes the default. A conversation stays on the legacy path until everyone in it can upgrade.
- **Trust the update itself** - we're planning how you'll verify that the update delivering all this new crypto really came from us, which, yes, is a signature problem, which is also a post-quantum problem. It's turtles all the way down. And full honesty: today our Linux updater checks a signature made with Ed25519, an elliptic-curve scheme. It's fast and well respected, it's not on the NSA's approved list, and like every elliptic curve, Shor's algorithm eats it for lunch. So the update path is on the migration plan too.

And because Concord Voice's code is public, source-available, you can go read all of it. The inventory, the plan, the tradeoffs, and the research we're basing it on. Kerckhoffs would be proud. The enemy knows the system, and so do you.

So the next time a headline tells you encryption is dead, do me a favor: ask which algorithm, at what cost, on what hardware, and who said so. Nine times out of ten, the answer falls apart by the second question.

Stay safe out there.

***Mark, Co-Founder***

*Professional paint mixer. Still can't un-mix it.*
