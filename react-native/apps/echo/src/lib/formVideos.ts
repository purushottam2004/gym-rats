/**
 * A form video per lift, opened on Instagram or YouTube (needs internet).
 * Linked, not copied: the videos stay their creators'. Picked from the titles.
 */
export type FormVideo = { url: string; by: string }

const reel = (id: string): FormVideo => ({
  url: `https://www.instagram.com/brofixesform/reel/${id}/`,
  by: '@brofixesform on Instagram',
})

const short = (id: string, channel: string): FormVideo => ({
  url: `https://www.youtube.com/shorts/${id}`,
  by: `${channel} on YouTube`,
})

const VIDEOS: Record<string, FormVideo> = {
  // Arnold press
  '0eadabb0-75f6-4b00-9f71-d37ededc52ed': reel('DhMpJEmo3dn'),
  // Shoulder: side raises
  '81bdfdc2-9145-469a-a8bf-546f6f4cd727': reel('DgNJoNRx3bg'),
  // Flat Dumbbell Press
  '06bf08ed-f190-4572-ac58-abaaac53e5b2': reel('Dfv-AwlRnFp'),
  // Lats Pull Wide Grip
  '13179761-18ff-4d34-a364-b4db69c90ed5': reel('DghHfseMdRb'),
  // Lats Pull Short Grip
  '6c05ca94-dfa9-43af-83f6-6d700e49d1a3': reel('DghHfseMdRb'),
  // Pec Dec Fly
  'b11b5c8f-0bef-49fb-89fa-16dbaa381fb3': reel('Dfv84KTRVh9'),
  // Biceps Hammer Curls
  'b1eb4add-ea7f-4ab0-a187-900e222d18bc': reel('Df762BzRnf1'),
  // Biceps Dumbbell Curls
  '5366ea63-15ac-420d-b6ab-9c748fea1afa': reel('DflvFSpRplx'),
  // Tricep rod pull down
  '0dbb166b-6d77-45e6-8c11-a4a91c17fd58': reel('Dfd_lAFRWEk'),
  // Tricep: V grip push down
  '8c1f00a5-76d6-472c-b18f-eafa7874089f': reel('Dfd_lAFRWEk'),
  // Calf Raises Machine
  '6e109aff-8056-40f0-856e-778468c96eca': reel('DgfU6qysSeq'),
  // Calf Raises Smith Machine
  '0d983825-3113-4934-87ae-1165df1bfcce': reel('DgfU6qysSeq'),
  // ABS: Machine Crunches
  '264112f2-d085-43e4-af2c-3121c0dcae64': short('mnRhbUB3Fjs', 'A creator'),
  // Assist Chin
  '51df1689-7156-48db-bdcf-a60ff28062da': short('Nqy1rtyVH2o', 'Colossus Fitness'),
  // Assist Dip
  '309899d2-d4c5-48e8-b3d8-7859a1932029': short('LH9iZNaO7oU', 'SE PRO-GRAM'),
  // Back Horizontal Pull
  '41148d1d-b811-4cc7-aab5-93f7462b91a4': short('x8ZqSKJlHK8', 'BeastLog'),
  // Back: Horizontal Rope Pull
  'c71d28e7-3a02-479c-971d-9c41f9a6937a': short('TiVV7Fd-_d4', 'Be Fit with Sanjay'),
  // Chest press
  '3317f498-81fa-4959-8c02-b2aec8426fa2': short('Qu7-ceCvq7w', 'Andrew Kwong (DeltaBolic)'),
  // Barbell squats
  '66bea8c8-7853-4e53-87f0-14440ea3087d': short('tNUq6b5t11Q', 'Andrew Kwong (DeltaBolic)'),
  // Bicep: barbell curl
  'd317a2ae-2a51-47ec-9901-3a6a466f6cd6': short('54x2WF1_Suc', 'Andrew Kwong (DeltaBolic)'),
  // Decline Dumbbell Press
  'b0e8ed6f-dddf-4cbc-91d5-398de2379d67': short('5BXRPRIKWhU', 'KC FITNESS'),
  // Forearm Curls
  '07fa01f3-6f78-48cb-95e6-a550a78b61da': short('mwrUu2Brf84', 'KC FITNESS'),
  // Leg Press Machine
  '99bc98d5-142f-4ce2-a5ce-a791fd1b5f8d': short('nDh_BlnLCGc', 'Jeff Nippard'),
  // Inclined Barbell Press
  'afc2509c-ad27-43ed-8076-dd906523410a': short('JgP9JJnmsjc', 'Andrew Kwong (DeltaBolic)'),
  // Flat Barbell Press
  'bd0a86be-a6cf-4e6d-9420-953c72b80be6': short('hWbUlkb5Ms4', 'Jeff Nippard'),
  // Double Leg Extension Machine
  '49625c9e-2bdb-42eb-8ebb-a54a01863b9f': short('uM86QE59Tgc', 'Andrew Kwong (DeltaBolic)'),
  // Inclined Press Machine
  'bdad7260-cd17-4bd7-b099-2cdcd05d0307': short('QBbsau-fUOg', 'Brandon Hepburn'),
  // Incline Dumbbell Press
  '83185e7f-8d9a-4fb4-8b6b-9165e9e5f50e': short('8fXfwG4ftaQ', 'Andrew Kwong (DeltaBolic)'),
  // Dumbbell Squats
  '8f3c3508-adfd-45a1-9e02-e2bd645bc6d7': short('OTyb4YUDYYY', 'Ulisses World'),
  // Shoulder warm-up
  '0ab19308-555c-41ab-a130-be9becf6193a': short('JuK8a3_Vcxc', '[P]rehab'),
  // Seated Hamstring Curls
  '2bcf3422-3807-4867-a728-a4d09e741ef6': short('xdbEG3xGLI8', 'Andrew Kwong (DeltaBolic)'),
  // Leg: bent-over hamstring stretch
  'aad66623-65ab-40bd-b47d-162d16625d9f': short('hu3jRvTc_po', 'Andrew Kwong (DeltaBolic)'),
  // Rear delt
  '8635ede1-71a4-4b5f-a8eb-41f2750e21c8': short('O2J8Qs7Wl3U', 'TylerPath'),
  // LEG: reverse curl Machine
  'c28871b4-b945-4cea-9bf2-4d220acdf220': short('LFLJ_di77Tc', 'FitForm 3D'),
  // Low row wide
  '83aa3813-ee78-4030-acf1-95710149b6cd': short('jYg5MEoPfSc', 'QuanBFit'),
  // Low row
  '30287fbe-714f-44f4-86ef-e3f551153e6c': short('0ncjdn9NkEQ', 'TylerPath'),
  // Rear Delt Fly
  '13a6d23f-7fcc-4229-b9a2-547b8e6f550b': short('LsT-bR_zxLo', 'Andrew Kwong (DeltaBolic)'),
  // Single Leg Extension Machine
  '8ce0dc74-6910-49a2-b084-73fac066b84b': short('yQPVg34Xjd4', 'Carico Coach'),
  // Tricep Extension Machine
  '15ef2e8f-2bad-44e1-b537-e3d98d13e584': short('1AFJTda1btg', 'Andrew Kwong (DeltaBolic)'),
  // Shoulder: front raise
  '43bc5187-dd35-4cea-ae3c-464575cb6b62': short('oxb8H0KlhHQ', 'Strong Muscle'),
  // Tricep Head Up
  '9b558220-408b-47c2-8ecf-522033bb9df7': short('NTk0Igxqcsk', 'Andrew Kwong (DeltaBolic)'),
  // Treadmill
  'ef565a98-a2ab-4257-afb1-06680159d500': short('U4uLGpN1d9Q', 'paul geraldo'),
  // Shrugs
  '8fc915c8-aae3-4efc-b4a3-cb749b53fda2': short('rFsSeClGnNA', 'Andrew Kwong (DeltaBolic)'),
  // Tricep: Rope Spread Pull Down
  '08650e1e-0ca8-4d40-bee8-1d2a4d442c9d': short('u36jNfqh8_U', 'Hazzytrainer'),
  // Tricep: Single Hand Rope Pull
  '76bf338b-1cf8-4c16-9e60-0ee7fa20ab2d': short('w5a5sErWIEw', 'Andrew Bambury'),
}

export function formVideo(liftId: string): FormVideo | null {
  return VIDEOS[liftId] ?? null
}
