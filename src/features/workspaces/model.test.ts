/**
 * Pins the client mirror of the ownership contract in
 * docs/foundations/entity-ownership.md. The SQL seams it mirrors:
 * entity_workspace_require() calls in 20261008000000_entity_workspaces.sql,
 * the dj owner-only branches in 20261201020000_dj_profile_phase2.sql, and the
 * check constraints on entity_claims.relationship and
 * school_instructor_relationships.roles.
 */
import { describe, expect, it } from "vitest";
import {
  CLAIM_RELATIONSHIP_LABELS,
  MEMBER_ROLE_LABELS,
  SCHOOL_RELATIONSHIP_ROLE_LABELS,
  SCHOOL_RELATIONSHIP_ROLE_MEANINGS,
  canEditProfile,
  canManageTeam,
  postingPath,
} from "./model";

describe("listing role ladder", () => {
  it("lets owner, manager and admin edit the profile, and refuses an editor", () => {
    expect(canEditProfile("owner")).toBe(true);
    expect(canEditProfile("manager")).toBe(true);
    expect(canEditProfile("admin")).toBe(true);
    expect(canEditProfile("editor")).toBe(false);
  });

  it("lets only owner and admin change the team", () => {
    expect(canManageTeam("owner")).toBe(true);
    expect(canManageTeam("admin")).toBe(true);
    expect(canManageTeam("manager")).toBe(false);
    expect(canManageTeam("editor")).toBe(false);
  });

  it("names exactly the three member roles the server accepts", () => {
    expect(Object.keys(MEMBER_ROLE_LABELS).sort()).toEqual(["editor", "manager", "owner"]);
  });
});

describe("posting entry", () => {
  it("gives an artist owner or manager the listing composer", () => {
    expect(postingPath("instructor", "i1", "ana", "owner")).toBe("/host/instructors/i1/events/new");
    expect(postingPath("instructor", "i1", "ana", "manager")).toBe("/host/instructors/i1/events/new");
  });

  it("sends an artist editor and every other role to the reviewed flyer page", () => {
    expect(postingPath("instructor", "i1", "ana", "editor")).toBe("/submit?instructor=ana");
    expect(postingPath("instructor", "i1", "ana", "admin")).toBe("/submit?instructor=ana");
    expect(postingPath("school", "s1", "casa", "owner")).toBe("/submit?school=casa");
    expect(postingPath("venue", "v1", "club", "owner")).toBe("/submit?venue=club");
    expect(postingPath("dj", "d1", "noche", "owner")).toBe("/submit?dj=noche&djId=d1");
  });
});

describe("mirrored vocabularies", () => {
  it("names the four claim relationships the server accepts", () => {
    expect(Object.keys(CLAIM_RELATIONSHIP_LABELS).sort()).toEqual(["manager", "owner", "self", "staff"]);
  });

  it("names the six school relationship roles and explains each one", () => {
    expect(Object.keys(SCHOOL_RELATIONSHIP_ROLE_LABELS).sort()).toEqual([
      "collaborator",
      "former_instructor",
      "founder",
      "guest_instructor",
      "instructor",
      "student_trainee",
    ]);
    for (const role of Object.keys(SCHOOL_RELATIONSHIP_ROLE_LABELS)) {
      expect(SCHOOL_RELATIONSHIP_ROLE_MEANINGS[role as keyof typeof SCHOOL_RELATIONSHIP_ROLE_MEANINGS]).toBeTruthy();
    }
  });
});
