import { describe, expect, it } from "vitest";
import { resourceCatalog } from "../../data/resources";
import { isToolSlug, toolPath } from "../../features/calculators/registry";
import * as legacy from "../../test/fixtures/legacy/calculations.js";
import { afterLogin } from "../../lib/auth/destination";
import { isValidHttpUrl } from "../../src/shared/types";

describe("迁移兼容性", () => {
  it("内置目录使用有效的分类标识和站点网址", () => {
    expect(new Set(resourceCatalog.map(category => category.id)).size).toBe(resourceCatalog.length);
    for (const category of resourceCatalog) {
      expect(category.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(category.label.trim()).not.toBe("");
      expect(new Set(category.items.map(site => site.url)).size, category.id).toBe(category.items.length);
      for (const site of category.items) {
        expect(isValidHttpUrl(site.url), site.name).not.toBeNull();
        expect(site.name.trim()).not.toBe("");
        expect(site.desc.trim(), site.name).not.toBe("");
      }
    }
  });

  it("迁移前的计算器收藏链接仍对应有效的独立路由", () => {
    for (const id of legacy.TOOL_SLUGS) {
      expect(isToolSlug(id) ? toolPath(id) : null, id).toBe(`/tools/${id.replace(/-calculator$/, "")}`);
    }
  });

  it("按原角色默认页及允许的深链决定登录去向", () => {
    expect(afterLogin("user")).toBe("/account");
    expect(afterLogin("admin")).toBe("/admin/account");
    expect(afterLogin("user", "/advertise?placement=free#apply")).toBe("/advertise?placement=free#apply");
    expect(afterLogin("user", "/admin/orders")).toBe("/account");
    expect(afterLogin("admin", "/account")).toBe("/admin/account");
    expect(afterLogin("admin", "/admin/sites?view=promotions")).toBe("/admin/sites?view=promotions");
  });
});
