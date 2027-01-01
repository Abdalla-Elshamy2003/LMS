package com.manarah.identity;

import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.exception.ApiExceptions.ForbiddenException;
import com.manarah.identity.domain.Role;

import java.util.EnumSet;
import java.util.Objects;
import java.util.Set;

/**
 * Who may hand out which role, and who may touch whose account. Only a super admin manages admins: a branch admin or an
 * academic manager who could make one, or edit one's email (and then reset its password by mail), would be one.
 */
final class RoleRules {
    /** Roles made from staff management. Students, parents and center admins are created by their own screens. */
    private static final Set<Role> STAFF = EnumSet.of(Role.TEACHER, Role.ASSISTANT, Role.ACCOUNTANT, Role.SUPPORT, Role.CONTENT_MANAGER);

    private RoleRules() {}

    /** The role named in a request, refused in Arabic (not as a server error) when it doesn't exist. */
    static Role parse(String name) {
        try {
            return Role.valueOf(Objects.toString(name, "").trim());
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("الدور ده مش موجود");
        }
    }

    static boolean isStaffAccount(Role role) {
        return STAFF.contains(role) || Role.ADMIN_ROLES.contains(role);
    }

    /** {@code headOffice} is false inside a teacher's space: the platform's admins live in head office only. */
    static void requireMayGrant(Role actor, Role wanted, boolean headOffice) {
        if (!isStaffAccount(wanted)) throw new BadRequestException("الدور ده مش بيتضاف من صفحة الموظفين");
        if (!Role.ADMIN_ROLES.contains(wanted)) return;
        if (actor != Role.SUPER_ADMIN) throw new ForbiddenException("الأدمن الرئيسي بس هو اللي يقدر يدي صلاحيات إدارة");
        if (!headOffice) throw new BadRequestException("حسابات الإدارة بتتضاف في الإدارة الرئيسية بس");
    }

    static void requireMayEdit(Role actor, Role target) {
        if (!isStaffAccount(target)) throw new BadRequestException("الحساب ده مش من الموظفين، عدّله من صفحته");
        if (Role.ADMIN_ROLES.contains(target) && actor != Role.SUPER_ADMIN)
            throw new ForbiddenException("الأدمن الرئيسي بس هو اللي يقدر يعدّل حسابات الإدارة");
    }
}
